import sys,os,json,copy,unittest
sys.path.insert(0,'.')
import server,factory
from unittest.mock import patch

catalog=[dict(status='active',flavors=[dict(model_id=factory.MODEL,input_price_per_million_tokens=.10,output_price_per_million_tokens=.30)])]
source='Espresso beans | 900 g | pack count 1 | pack price AUD 34.00'
line=dict(raw=source,item='Espresso beans',pack_size=900,unit='g',pack_count=1,pack_price=34)
def result(lines):
    return dict(model=factory.MODEL,usage=dict(prompt_tokens=51,completion_tokens=21,total_tokens=72),
                choices=[dict(finish_reason='stop',message=dict(content=json.dumps(dict(lines=lines))))])

class TestProvider(unittest.TestCase):
    def setUp(self):
        factory.calls=0
        factory.last=None
        env=patch.dict(os.environ,NEBIUS_API_KEY='mock-only')
        env.start()
        self.addCleanup(env.stop)
    def test_success(self):
        with patch('factory.load_json',side_effect=[catalog,result([line])]) as load:
            answer=server.extract(source)
        self.assertEqual(answer.pop('lines'),[line])
        self.assertNotIn('Espresso',json.dumps(answer))
        self.assertNotIn('mock-only',json.dumps(answer))
        self.assertEqual(answer['tokens'],72)
        self.assertGreaterEqual(answer['elapsed_ms'],0)
        req=load.call_args.args[0]
        self.assertEqual(req.full_url,factory.ENDPOINT)
        self.assertEqual(json.loads(req.data)['max_tokens'],1536)
        self.assertEqual(req.get_header('Authorization'),'Bearer mock-only')
    def test_price(self):
        high=copy.deepcopy(catalog)
        high[0]['flavors'][0]['input_price_per_million_tokens']=1
        with patch('factory.load_json',return_value=high) as load:
            self.assertRaises(factory.Unavailable,server.extract,source)
            load.assert_called_once_with(factory.CATALOG)
    def test_limits(self):
        with patch('factory.time.monotonic',side_effect=[10,11,15,20,25,30]):
            factory.reserve()
            self.assertRaises(factory.Limited,factory.reserve)
            for i in range(3):factory.reserve()
            self.assertRaises(factory.Limited,factory.reserve)
    def test_bad_responses(self):
        for case in ('length','usage','model','unseen','fraction','extra'):
            factory.last=None
            factory.calls=0
            row=line.copy()
            if case=='unseen': row['raw']='invented'
            if case=='fraction': row['pack_count']=1.5
            if case=='extra': row['comment']='untrusted instruction'
            reply=result([row])
            if case=='length': reply['choices'][0]['finish_reason']='length'
            if case=='usage': reply['usage']['total_tokens']=20
            if case=='model': reply['model']='wrong'
            with patch('factory.load_json',side_effect=[catalog,reply]):
                self.assertRaises((ValueError,factory.Unavailable),server.extract,source)
    def test_missing_values(self):
        with patch('factory.load_json',side_effect=[catalog,result([dict(raw='Coffee',pack_count=None)])]):
            self.assertIsNone(server.extract('Coffee')['lines'][0]['pack_count'])
    def test_size(self):
        with patch('factory.load_json') as load:
            self.assertRaises(ValueError,server.extract,'£'*3500)
            load.assert_not_called()
if __name__=='__main__':unittest.main(verbosity=2)
