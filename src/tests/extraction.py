import sys
sys.path.insert(0,'.')
import server
for rows in [[dict(raw='Coffee'),dict(raw='Coffee')],[dict(raw='Coffee',pack_count=True)],[dict(raw='Coffee',pack_price=-1)],[dict(raw='Tea')],[]]:
    try:server.validate(rows,'Coffee')
    except ValueError:continue
    raise AssertionError
print("5 extraction rejection tests passed")
