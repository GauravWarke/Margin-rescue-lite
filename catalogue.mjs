import {writeFileSync,copyFileSync} from 'node:fs'

const entries=[
 ['lite','Margin Rescue Lite','Free','Independent food businesses','Find the price rises hidden in your invoices.','Compare pack sizes and unit prices, check the weekly impact and decide whether to contact your supplier or change a menu price.','./#purchases','Check my costs','./?start=example#home','Try sample invoices',
 ['Compare like for like','Check the price per gram, litre or item even when the pack changes.'],['Check the evidence','Review the invoice rows and assumptions behind each estimate.'],['Decide what to do','Check margins or draft a supplier enquiry before changing your prices.']],
 ['pro','Margin Rescue Pro','Preview','Single-venue owners','Rank supplier increases and model a price adjustment.','Pro is planned for owners who want recurring supplier checks and connected purchase records. You can already review saved prices in Lite.','./#ledger','Open Lite cost monitor','./?start=example#home','Try sample invoices',
 ['Available in Lite','Review supplier prices at 7, 14 or 30 day intervals while using the monitor.'],['In the pilot','Review one connected Xero bill or Square order with an authorised test account.'],['Planned for Pro','Automatic imports and reminders outside the app.']],
 ['teams','Margin Rescue Teams','Preview','Multi-venue operators','Assign reviews and track progress by venue.','Teams will bring several locations into one owner view. The pilot supports sharing a limited summary for a saved venue.','./#shift','Explore Business Overview','./#settings','View Lite settings',
 ['Owner controls','The pilot lets an owner grant or revoke access for a verified viewer.'],['Limited visibility','Viewers see counts, the latest purchase date and open issues. Prices and invoice lines stay private.'],['Planned for Teams','Compare locations side by side and assign follow-ups to managers.']],
 ['partners','Margin Rescue Partners','Preview','Accountants and advisers','Prepare a venue briefing and download your advice.','Partners will help advisers review supplier changes across independent businesses. Client workspaces and delegated access are still in planning.','./?start=example#home','Review a Lite example','./#methods','Check calculation methods',
 ['Start with the evidence','Use sample invoices to see the figures an owner can review today.'],['Planned client access','Each business would explicitly grant access to its own records.'],['Planned reporting','Prepare separate client summaries with unresolved questions and agreed actions.']],
 ['coffee-compare','Coffee Compare','Free','Café customers','Find the coffee worth going back for.','Compare two cafés on price and taste, then check how a regular order fits your budget. Your coffee choices stay separate from business records.','coffee.html#compare','Compare drinks','coffee.html#budget','Plan my budget',
 ['Compare','Rate the same drink and serving size at two cafés.'],['Budget and rewards','Check your weekly spend and the effect of a loyalty offer.'],['Shortlist','Keep your preferred options together for the next visit.']],
 ['rescue','Rescue','Included in Lite','In-app guidance','Get help with your next step.','Ask Rescue where to start, how to read a result or how to use the pricing calculator. Guided help is available in Lite. AI replies depend on configuration.','./?start=rescue#home','Ask Rescue','./#resources','Read FAQs',
 ['Find a tool','Ask how to compare invoices or record waste.'],['Check the figures','Use the linked calculator to verify advice before you act.'],['Keep details private','Leave customer names, invoice references and sensitive figures out of chat.']]
]
const link=(href,label)=>'<a href="'+href+'">'+label+'</a>'
const cards=entries.map(([slug,name,status,audience,title])=>'<a class="tile" href="'+(slug+'.html')+'"><small>'+status+'</small><h2>'+name+' ↗</h2><p>'+title+'</p><span>'+audience+'</span></a>')
export function catalogue(accounts){
 copyFileSync('src/catalogue.css','public/catalogue.css')
 const nav='<header><a class="brand" href="products.html">Margin Rescue</a><nav aria-label="Products and support">'+link('products.html','Products')+link('products.html#industries','Industries')+link('products.html#pricing','Pricing')+link('./#resources','Resources')+(accounts?link('./?start=account#settings','Pilot sign-in'):'')+'</nav>'+link('./#purchases','Start free →')+'</header>'
 function page(slug,title,body){
   writeFileSync('public/'+slug+'.html','<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><link rel="stylesheet" href="catalogue.css"></head><body>'+nav+'<main>'+body+'</main><footer>'+link('./#home','← Back to Lite')+link('products.html','All products')+link('./#privacy','Privacy')+'</footer></body></html>')
 }
 page('products','Margin Rescue | Products',`
 <section class="lead"><small>Margin Rescue · Products</small><h1>What would you like to check?</h1><p>Start with supplier costs for your business or compare coffee for yourself.</p></section>
 <h2 class="group">Business tools</h2><div class="grid">${cards[0]}${cards[5]}</div>
 <h2 class="group">Business workspaces · Preview</h2><div class="grid">${cards.slice(1,4).join('')}</div>
 <h2 class="group">Personal tools</h2><div class="grid">${cards[4]}</div>
 <section id="industries"><h2>Industries</h2><p>Choose a starting point in Lite. Each opens a choice of an empty shift or an example.</p>
 <div class="actions">${['Café','Bakery','Grocery brand'].map((name,i)=>link('./?industry='+i+'#shift',name)).join('')}</div></section>
 <section id="pricing"><h2>Pricing</h2><p>Lite and Coffee Compare are free. Rescue guidance is included in Lite. Pro, Teams and Partners have no published prices or public checkout.</p>${link('lite.html','Explore free tools →')}</section>`)
 for(const [slug,name,status,audience,title,description,href,action,other,secondary,...features] of entries){
  if(status==='Preview'){
    writeFileSync('public/'+slug+'.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} | Product tour</title><link rel="stylesheet" href="tour.css"></head>
    <body class="${slug}"><header><a href="./#home">Margin Rescue <b>${name.split(' ').pop()}</b></a><a href="products.html">All products</a><a class="open" href="./#${slug}">Open ${name.split(' ').pop()} ↗</a></header>
    <main></main><footer>Interactive preview · Fictional data · Changes stay in this tab until reload.<a href="./#${slug}">Enter workspace ↗</a></footer><script src="tour.js"></script></body></html>`)
    continue
  }
  page(slug,name,`<section class="lead"><small>${audience} · ${status}</small><h1>${name}</h1><h2>${title}</h2><p>${description}</p><div class="actions">${link(href,action)}${link(other,secondary)}${slug==='coffee-compare'?link('coffee.html?start=example#compare','Try sample prices'):''}</div>
  <p>${slug==='lite'?'Unsaved comparisons clear on reload. Device history is optional in Settings.':slug==='rescue'?'Try asking “How do I compare invoices?” Check the reply mode before sending. Keep private details out of chat.':'Try two regular lattes at A$5 and A$5.50. Personal choices stay in this tab, separate from business data.'}</p></section>
  <div class="grid">${features.map(([heading,body])=>'<article><h2>'+heading+'</h2><p>'+body+'</p></article>').join('')}</div>
  <section><h2>Pricing</h2><p>${status==='Preview'?'Pricing is undecided. The links above open existing Lite tools.':status==='Free'?'Free to use without an account.':'Included with the free Lite workspace.'}</p>${link('products.html','Compare all products →')}</section>`)
 }
}
