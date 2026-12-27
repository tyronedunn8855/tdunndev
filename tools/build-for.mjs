// Builds /for (the hub) and /for/<trade> from the data below, using websites.html for the head, header, menu and footer.
// Run from the repo root after editing:  node tools/build-for.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const PROOF = {
  ken: { name: 'ken.didit', url: 'https://kendidit.vercel.app', img: 'kenya', what: 'Pick from 23 styles, see the price and time, choose an open day, pay the deposit. Kenya edits hours, prices and photos from her phone.' },
  mar: { name: 'Mar Latrice Styles', url: 'https://mariahhairpage.vercel.app', img: 'mariah', what: 'Every service lists its price, deposit and time, with her policies in plain words before anyone books.' },
  dawg: { name: 'Dawg City', url: 'https://dawgcity.vercel.app', img: 'dawgcity', what: 'The full menu with prices, a live open or closed badge, and buttons straight to pickup and delivery.' },
  ecu: { name: 'Essence of Childcare University', url: 'https://www.essencechildcare.com', img: 'essence', what: 'Tour, enrollment and job forms that land in the center’s own console, with a call bar on phones.' }
};
const near = (who, why) => `I haven’t built one for ${who} yet, so yours would be the first. ${why}`;

// c: phone sample colors [background, text, accent, text on accent]; f: display font; act: phone button; rows: sample lines
const T = [
  { id: 'hair', nav: 'Braids and hair', one: 'a braider or stylist', h: 'Websites for braiders and stylists.',
    say: 'Your styles, prices and open days in one link, so the “how much?” messages answer themselves.',
    q: [['How much for medium knotless?', 'Every style and size with its price and how long it takes.'], ['Do you have anything Saturday?', 'Only the days you open can be picked.'], ['Is hair included?', 'Your prep and hair rules, right where people choose a style.'], ['How do I hold my spot?', 'A deposit by card or Apple Pay, paid to your own Stripe account.']],
    proof: ['ken', 'mar'], intro: 'Two Milwaukee-area stylists already run on sites I built.',
    send: 'your styles and prices, your policies, and 5 to 10 photos of your work',
    c: ['#f3dfd3', '#33160f', '#8c2f1d', '#fff6ef'], f: 'Gloock', title: 'Braids, booked in a minute', rows: ['Knotless', 'Fulani', 'Loc retwist'], kind: 'days', act: 'Pick a day' },
  { id: 'barbers', nav: 'Barbers', one: 'a barber', h: 'Websites for barbers and shops.',
    say: 'Every barber, cut and price on one page, with your hours and a button to book or call.',
    q: [['You taking walk-ins?', 'Your walk-in rule and hours at the top, with open or closed shown live.'], ['Who’s cutting today?', 'Each barber with their cuts and their own way to book.'], ['How much for a cut and beard?', 'The full price list, no guessing.'], ['Where y’all at?', 'One tap for directions, one tap to call.']],
    proof: ['mar', 'ken'], intro: near('a barbershop', 'The closest are these two booking sites, which use the same parts: a price list, open days and deposits.'),
    send: 'your cuts and prices, your barbers’ names, your hours, and a few photos of fresh cuts',
    c: ['#14213a', '#f4f1e8', '#e8483b', '#160504'], f: 'Shoulders', title: 'Fresh cuts. Walk in or book.', rows: ['Haircut', 'Cut and beard', 'Kids cut'], kind: 'days', act: 'Book a chair' },
  { id: 'nails', nav: 'Nails, lashes, makeup', one: 'a nail or lash artist', h: 'Websites for nail, lash and makeup artists.',
    say: 'Your sets, prices and rules in one place, so clients arrive knowing what they want and what it costs.',
    q: [['How much for this set?', 'Prices by length and design, next to photos of your real work.'], ['Do you do fills on other people’s work?', 'Your rules, in your words, before they book.'], ['When’s your next opening?', 'The days you open, and nothing else.'], ['Can I see more of your work?', 'A gallery at full quality that isn’t buried in a feed.']],
    proof: ['ken', 'mar'], intro: near('a nail or lash artist', 'Hair is the closest: same appointments, same deposits, same “how much?” messages.'),
    send: 'your sets and prices, your policies, and 5 to 10 photos of your work',
    c: ['#f7cfdd', '#3b0a24', '#b3125f', '#fff3f8'], f: 'Gloock', title: 'Sets worth showing off', rows: ['Full set', 'Fill', 'Classic lashes'], kind: 'days', act: 'See openings' },
  { id: 'food', nav: 'Food trucks and restaurants', one: 'a food business', h: 'Websites for food trucks and restaurants.',
    say: 'Your menu, today’s hours and where to find you, on one page that opens fast on a phone.',
    q: [['Where y’all at today?', 'This week’s stops with one-tap directions.'], ['What’s on the menu?', 'Real text with prices, not a blurry photo of a board.'], ['Are you open?', 'Open or closed, shown live from your hours.'], ['Do you cater?', 'A request form with the date, headcount and budget filled in.']],
    proof: ['dawg'], intro: 'Dawg City, the hot dog stand in the 3rd Street Market Hall, runs on a site I built.',
    send: 'your menu, your usual schedule, and a few food photos',
    c: ['#ffc629', '#2a1400', '#c22a12', '#fff7e0'], f: 'Shoulders', title: 'Find the truck. Know the menu.', rows: ['House special', 'Loaded fries', 'Fresh lemonade'], kind: 'stops', act: 'Get directions' },
  { id: 'bakers', nav: 'Bakers and caterers', one: 'a baker or caterer', h: 'Websites for bakers and caterers.',
    say: 'Your flavors, sizes and order rules up front, and a form that brings you every detail at once.',
    q: [['How much for a cake for 30?', 'Sizes and starting prices, side by side.'], ['How far ahead do I order?', 'Your lead time, shown before the form.'], ['What flavors do you have?', 'The full list, changed whenever you change it.'], ['Can you make one like this?', 'A request form with the date, size and idea in one message.']],
    proof: ['dawg', 'ecu'], intro: near('a baker or caterer', 'The closest are a food menu and a set of request forms I already have running.'),
    send: 'your flavors and sizes, your order rules, and 5 to 10 photos',
    c: ['#dcebdc', '#17321f', '#1f6b3f', '#f4fff5'], f: 'Gloock', title: 'Made to order, just for your day', rows: ['Birthday cake', 'Cupcakes, dozen', 'Party tray'], kind: 'ask', ask: 'When’s the party?', act: 'Start an order' },
  { id: 'detailing', nav: 'Detailing and auto', one: 'a detailer or mechanic', h: 'Websites for detailers and mobile mechanics.',
    say: 'Packages, prices and before-and-afters on one link, with a request form that asks what you’d ask.',
    q: [['How much for an SUV?', 'Packages priced by vehicle size.'], ['What’s included?', 'Each package spelled out, so nobody argues later.'], ['Do you come to me?', 'Your service area and what you need on site.'], ['Can you do Friday?', 'A request with the car, the day and the address already in it.']],
    proof: ['ken', 'ecu'], intro: near('a detailer', 'The closest are a booking flow with prices and times, and request forms that reach the owner.'),
    send: 'your packages and prices, your service area, and a few before-and-after photos',
    c: ['#0d3b45', '#e9fbff', '#5fe0d0', '#03211f'], f: 'Shoulders', title: 'Your driveway. Showroom clean.', rows: ['Interior', 'Exterior', 'Full detail'], kind: 'days', act: 'Request a day' },
  { id: 'home-services', nav: 'Cleaning, lawn, snow, repairs', one: 'a home service', h: 'Websites for cleaners, lawn and snow crews, and handymen.',
    say: 'What you do, where you go and a quote form, so a neighbor’s recommendation has somewhere to land.',
    q: [['Do you come out to West Allis?', 'The areas you cover, listed plainly.'], ['How much for a two-bedroom?', 'Starting prices, or a quote form that asks the right questions.'], ['Can you come this week?', 'Call and text buttons that stay on screen.'], ['Can I see your work?', 'Before-and-after photos from real jobs.']],
    proof: ['ecu', 'mar'], intro: near('a home service', 'The closest are request forms that land in the owner’s own console, and a plain price list.'),
    send: 'your services, the areas you cover, and a few photos from real jobs',
    c: ['#d8e6f7', '#0c2440', '#1b55a8', '#f3f8ff'], f: 'Gloock', title: 'A cleaner home by the weekend', rows: ['Standard clean', 'Deep clean', 'Move-out clean'], kind: 'ask', ask: 'How many rooms?', act: 'Get a quote' },
  { id: 'shops', nav: 'Clothing and makers', one: 'a clothing brand or maker', h: 'Websites for clothing brands, makers and vendors.',
    say: 'Everything you make in one place, with prices, sizes and a button to wherever you sell it today.',
    q: [['Is this still available?', 'Each piece with its price, sizes and whether it’s left.'], ['Where can I buy it?', 'A button to your Etsy, your checkout link or your DMs.'], ['When’s the next drop?', 'The date, at the top of the page.'], ['What markets are you at?', 'Your next pop-ups with directions.']],
    proof: ['dawg'], intro: near('a clothing brand or maker', 'The closest is a 39-item menu with prices that sends people to the ordering page the owner already uses.'),
    send: 'your products and prices, where you sell now, and 5 to 10 photos',
    c: ['#e4ff5a', '#1a1a10', '#1a1a10', '#e4ff5a'], f: 'Shoulders', title: 'New drop. See it all here.', rows: ['Heavy tee', 'Hoodie', 'Market tote'], kind: 'grid', act: 'Shop the drop' },
  { id: 'childcare', nav: 'Childcare and tutoring', one: 'a childcare or tutoring business', h: 'Websites for daycares, camps and tutors.',
    say: 'Ages, hours, tuition and how to enroll, answered before a parent has to call.',
    q: [['Do you have openings?', 'Current openings by age, changed when they fill.'], ['What are your hours?', 'Your hours, with open or closed shown live.'], ['Do you take Wisconsin Shares?', 'How payment works, in plain words.'], ['Can we come see it?', 'A tour request with the child’s age and the best time to call.']],
    proof: ['ecu'], intro: 'Essence of Childcare University, open 6 AM to midnight in Milwaukee, runs on a site I built.',
    send: 'your ages, hours and tuition, how to enroll, and a few photos of your space',
    c: ['#ffe2b8', '#3a1e00', '#1f5fa8', '#f5faff'], f: 'Gloock', title: 'A place they run into', rows: ['Infants', 'Toddlers', 'Preschool'], kind: 'ask', ask: 'How old is your child?', act: 'Schedule a tour' },
  { id: 'events', nav: 'Photo, DJ, party and events', one: 'an event business', h: 'Websites for photographers, DJs and party rentals.',
    say: 'Your best work first, then packages and a date request, so you stop retyping the same quote.',
    q: [['Are you free June 12?', 'A request that starts with the date and the place.'], ['What do your packages include?', 'Hours, extras and starting prices, compared side by side.'], ['Can I see past events?', 'A gallery at full quality.'], ['Do you travel?', 'Your area and any travel fee, up front.']],
    proof: ['ecu', 'mar'], intro: near('a photographer, DJ or rental company', 'The closest are a site with request forms and a service menu with clear prices.'),
    send: 'your packages, your area, and 5 to 10 photos from past events',
    c: ['#3d1650', '#fdeeff', '#ff9d4d', '#2b0b00'], f: 'Gloock', title: 'Your date, handled', rows: ['Two hours', 'Half day', 'Full day'], kind: 'days', act: 'Check my date' },
  { id: 'fitness', nav: 'Trainers and classes', one: 'a trainer or class', h: 'Websites for trainers, dance and fitness classes.',
    say: 'Your schedule, prices and first step on one page, so interested people actually show up.',
    q: [['What time is class?', 'This week’s schedule, not last month’s flyer.'], ['How much is it?', 'Drop-in, pack and monthly prices together.'], ['I’m a beginner, is that okay?', 'What to expect and what to bring the first time.'], ['Where is it?', 'One-tap directions and a contact button.']],
    proof: ['mar', 'ecu'], intro: near('a trainer or class', 'The closest are a full service menu with prices and times, and sign-up forms that reach the owner.'),
    send: 'your schedule, your prices, and a few photos of you coaching',
    c: ['#ff5a36', '#210500', '#210500', '#ffe9e2'], f: 'Shoulders', title: 'First class starts here.', rows: ['Drop-in', 'Class pack', 'One on one'], kind: 'days', act: 'Save my spot' },
  { id: 'pets', nav: 'Groomers and pet care', one: 'a groomer or pet sitter', h: 'Websites for groomers, walkers and pet sitters.',
    say: 'Services by size, your area and a request form that asks about the dog before you meet it.',
    q: [['How much for a big dog?', 'Prices by size and coat.'], ['Do you come to the house?', 'The areas you cover and how a visit works.'], ['He’s nervous, is that okay?', 'A form with breed, size and temperament, so there are no surprises.'], ['When can you take him?', 'The days you open for booking.']],
    proof: ['ken', 'ecu'], intro: near('a groomer or pet sitter', 'The closest are a booking flow with prices and times, and forms that collect details before a visit.'),
    send: 'your services and prices, the areas you cover, and a few photos',
    c: ['#bfe3d0', '#0e2b20', '#0e5a3f', '#effff7'], f: 'Gloock', title: 'Good dogs, freshly groomed', rows: ['Small dog', 'Medium dog', 'Large dog'], kind: 'days', act: 'Request a visit' }
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const src = readFileSync('websites.html', 'utf8');
const [before, rest] = [src.slice(0, src.indexOf('<main')), src.slice(src.indexOf('</main>') + 7)];
const SITE = 'https://tdunndev.vercel.app';

function sub(s, re, to) { if (!re.test(s)) throw new Error('websites.html changed, no match for ' + re); return s.replace(re, () => to); }
function page({ path, title, desc, nav, main }) {
  let b = before;
  b = sub(b, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  b = sub(b, /(<meta name="description" content=")[^"]*"/, `<meta name="description" content="${esc(desc)}"`);
  b = sub(b, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${path}">`);
  b = sub(b, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}${path}">`);
  b = sub(b, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(title)}">`);
  b = sub(b, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(desc)}">`);
  b = b.replace(/href="(favicon|apple-touch)/g, 'href="/$1');
  b = sub(b, /<link rel="stylesheet" href="\/v8\/v8-theme.css">/, '<link rel="stylesheet" href="/v8/v8-theme.css">\n  <link rel="stylesheet" href="/for/for.css">');
  b = sub(b, /<a class="skip"[^>]*>[^<]*<\/a>/, '<a class="skip" href="#start">Skip to the free sample form</a>');
  b = sub(b, /<nav class="nav"[\s\S]*?<\/nav>/, `<nav class="nav" aria-label="Sections">${nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>`);
  return `${b}<main id="top" class="for">${main}\n  </main>${rest}`;
}

const phone = t => `<div class="ph ph-${t.id} k-${t.kind}" role="img" aria-label="Example phone layout for ${t.one}: ${esc(t.title)}, with ${t.rows.join(', ').toLowerCase()} and a ${t.act} button"><div class="ph-in" aria-hidden="true">
        <p class="ph-top"><b>Your name here</b><span>Open now</span></p>
        <p class="ph-h">${t.title}</p>
        ${{ days: '<ul class="ph-days"><li>Thu</li><li class="on">Fri</li><li>Sat</li><li>Sun</li></ul>', stops: '<p class="ph-note"><b>Today’s stop</b>Your corner, your hours</p>', ask: `<p class="ph-note"><b>${t.ask}</b>Tap to choose</p>`, grid: '<div class="ph-grid"><i></i><i></i></div>' }[t.kind]}
        <ul class="ph-rows">${t.rows.map(r => `<li><span>${r}</span><span>Your price</span></li>`).join('')}</ul>
        <p class="ph-act">${t.act}</p>
      </div></div>`;

const cost = `
    <section class="sec wrap" id="cost" aria-labelledby="cost-t">
      <header class="sec-head"><h2 class="h-sec" id="cost-t">See it first. Then decide.</h2></header>
      <div class="rates">
        <dl class="rate">
          <div><dt><b>Free sample</b><small>A real page with your name and your work</small></dt><dd><strong>$0</strong></dd></div>
          <div><dt><b>Keep the website</b><small>Only if you like the sample</small></dt><dd><strong>$80</strong><small>one time</small></dd></div>
          <div><dt><b>Your own domain</b><small>Optional. Price depends on the name</small></dt><dd><strong>At cost</strong></dd></div>
          <div><dt><b>Updates</b><small>Optional. Text me a change and I make it</small></dt><dd><strong>$15</strong><small>a month</small></dd></div>
        </dl>
        <ol class="steps">
          <li><b>Send me the basics</b><span>Your page name is enough to start.</span></li>
          <li><b>I build your sample</b><span>You open it on your own phone.</span></li>
          <li><b>You decide</b><span>Keep it for $80, or walk away and owe nothing.</span></li>
        </ol>
      </div>
    </section>`;

const form = (subject, send) => `
    <section class="sec wrap" id="start" aria-labelledby="start-t">
      <header class="sec-head"><h2 class="h-sec" id="start-t">Get your free sample.</h2>
        <p class="lede">Three boxes. No payment info, and nothing to sign.</p></header>
      <div class="for-start">
        <div data-form-wrap>
          <form class="form" novalidate aria-label="Free sample request">
            <input type="hidden" id="f-subject" name="subject" value="${esc(subject)}">
            <div class="row2">
              <div class="field"><label for="f-name">Your name</label><input id="f-name" name="from_name" type="text" autocomplete="name" maxlength="120" required aria-describedby="e-name"><p class="err" id="e-name"></p></div>
              <div class="field"><label for="f-email">Your email</label><input id="f-email" name="from_email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="200" required aria-describedby="e-email"><p class="err" id="e-email"></p></div>
            </div>
            <div class="field"><label for="f-msg">Your business, and your Instagram, TikTok or Facebook page</label><textarea id="f-msg" name="message" maxlength="4000" required aria-describedby="e-msg"></textarea><p class="err" id="e-msg"></p></div>
            <div class="hp" aria-hidden="true"><label for="f-web">Leave this empty</label><input id="f-web" name="website" type="text" tabindex="-1" autocomplete="off"></div>
            <p class="status" role="status" aria-live="polite"></p>
            <div><button type="submit" class="btn btn-lit btn-lg">Get my free sample</button></div>
          </form>
          <div class="sent" hidden tabindex="-1">
            <h3>Got it. Thank you.</h3>
            <p>I reply by email, usually within a day, to set up your free sample.</p>
            <button type="button" class="btn" data-again>Send another request</button>
          </div>
        </div>
        <div class="for-dm">
          <h3>Rather message me?</h3>
          <p>Send “sample” to <a href="https://instagram.com/hermesblankets" target="_blank" rel="noopener">@hermesblankets</a> on Instagram, or <a href="mailto:tyrone.dunn8855@gmail.com?subject=${encodeURIComponent(subject)}">email me</a>.</p>
          <p>It helps to have ${send}. If you don’t have it all, send what you’ve got.</p>
        </div>
      </div>
    </section>`;

const proof = (ids, intro, h = 'Live sites you can open now.') => `
    <section class="sec wrap" id="proof" aria-labelledby="proof-t">
      <header class="sec-head"><h2 class="h-sec" id="proof-t">${h}</h2><p class="lede">${intro}</p></header>
      <ul class="for-proof n${ids.length}">${ids.map(i => PROOF[i]).map(p => `
        <li><a href="${p.url}" target="_blank" rel="noopener"><span class="phone"><img src="/img/sites/${p.img}-mobile.webp" srcset="/img/sites/${p.img}-mobile-260.webp 260w, /img/sites/${p.img}-mobile.webp 520w" sizes="(max-width: 760px) 42vw, 260px" width="520" height="1125" alt="" loading="lazy" decoding="async"></span><span class="for-pt"><b>${p.name}</b><span>${p.what}</span><u>Open the live site</u></span></a></li>`).join('')}
      </ul>
    </section>`;

const trades = (skip, h) => `
    <section class="sec wrap" id="trades" aria-labelledby="trades-t">
      <header class="sec-head"><h2 class="h-sec" id="trades-t">${h}</h2></header>
      <ul class="for-list">${T.filter(t => t.id !== skip).map(t => `<li><a href="/for/${t.id}">${t.nav}</a></li>`).join('')}${skip ? '<li><a href="/for">Something else</a></li>' : '<li><a href="#start">Something else? Tell me</a></li>'}</ul>
    </section>`;

const acts = `<div class="for-act"><a class="btn btn-lit btn-lg" href="#start">Get a free sample</a><a class="btn btn-lg" href="https://instagram.com/hermesblankets" target="_blank" rel="noopener">DM me on Instagram</a></div>
          <p class="for-fine">$80 one time if you keep it. Nothing if you don’t.</p>`;

mkdirSync('for', { recursive: true });
for (const t of T) {
  const main = `
    <section class="for-hero wrap" aria-labelledby="t">
      <div class="for-copy">
        <h1 class="for-h" id="t">${t.h}</h1>
        <p class="hero-say">${t.say}</p>
        ${acts}
      </div>
      <figure class="for-fig">${phone(t)}<figcaption>Example layout, not a real business. Yours uses your name, photos and prices.</figcaption></figure>
    </section>
    <section class="sec wrap" id="answers" aria-labelledby="q-t">
      <header class="sec-head"><h2 class="h-sec" id="q-t">Your page answers these for you.</h2></header>
      <dl class="for-qa">${t.q.map(([q, a]) => `<div><dt>“${q}”</dt><dd>${a}</dd></div>`).join('')}</dl>
    </section>${proof(t.proof, t.intro)}${cost}${form(`Free sample: ${t.nav} (from /for/${t.id})`, t.send)}${trades(t.id, 'Not your kind of business?')}`;
  writeFileSync(`for/${t.id}.html`, page({ path: `/for/${t.id}`, title: `${t.h.replace(/\.$/, '')} | Tyrone Dunn, Milwaukee`, desc: `${t.say} Free sample first, $80 one time if you keep it.`, nav: [['#answers', 'What it answers'], ['#proof', 'Live sites'], ['#cost', 'Cost'], ['/for', 'All businesses']], main }));
}

const hub = `
    <section class="for-hero wrap" aria-labelledby="t">
      <div class="for-copy">
        <h1 class="for-h" id="t">You run the business. I’ll build the website.</h1>
        <p class="hero-say">For Milwaukee small businesses that live on Instagram, TikTok or Facebook. You see a free sample before you pay anything.</p>
        ${acts}
      </div>
      <figure class="for-fig">${T.map(phone).join('\n      ')}<figcaption>Example layouts, not real businesses. Yours uses your name, photos and prices.</figcaption></figure>
      <fieldset class="for-pick"><legend>What do you do?</legend><div>${T.map((t, i) => `<label><input type="radio" name="trade" id="p-${t.id}"${i ? '' : ' checked'}><span>${t.nav}</span></label>`).join('')}</div>
        <p class="for-go">${T.map(t => `<a class="go-${t.id}" href="/for/${t.id}">See what I’d build for ${t.one}</a>`).join('')}</p></fieldset>
    </section>
    <section class="sec wrap" id="fit" aria-labelledby="fit-t">
      <header class="sec-head"><h2 class="h-sec" id="fit-t">You probably need one if…</h2></header>
      <ul class="for-fit"><li>You type the same price in your DMs every day.</li><li>Your only link is a Facebook page or a list of links.</li><li>Your menu or price list is a photo people have to zoom into.</li><li>Your website is down, out of date, or marked “Not secure”.</li></ul>
      <p class="lede">If people already find you, book you and pay you without asking anything, you may not need me. I’ll tell you so.</p>
    </section>${proof(['ken', 'dawg', 'ecu', 'mar'], 'Four local businesses, each with a site built around what their customers ask.')}${trades('', 'Find your kind of business.')}${cost}${form('Free sample (from /for)', 'your services and prices, your hours, and 5 to 10 photos')}`;
writeFileSync('for/index.html', page({ path: '/for', title: 'Websites for Milwaukee small businesses | Tyrone Dunn', desc: 'Barbers, bakers, detailers, cleaners, shops and more. See a free sample first, then $80 one time if you keep it.', nav: [['#fit', 'Is it for you?'], ['#proof', 'Live sites'], ['#cost', 'Cost'], ['/', 'Portfolio']], main: hub }));

// phone colors and the no-script picker, one line per trade
const base = readFileSync('tools/for.base.css', 'utf8');
writeFileSync('for/for.css', base + '\n/* generated per trade by tools/build-for.mjs */\n' + T.map(t =>
  `.ph-${t.id} { --b: ${t.c[0]}; --t: ${t.c[1]}; --a: ${t.c[2]}; --on: ${t.c[3]}; --f: "${t.f}"; }\n.for-hero:has(#p-${t.id}:checked) :is(.ph-${t.id}, .go-${t.id}) { display: block; }`).join('\n') + '\n');

// sitemap: add any missing pages
let map = readFileSync('sitemap.xml', 'utf8');
for (const p of ['/for', ...T.map(t => '/for/' + t.id)]) if (!map.includes(`${SITE}${p}</loc>`)) map = map.replace('</urlset>', `  <url><loc>${SITE}${p}</loc></url>\n</urlset>`);
writeFileSync('sitemap.xml', map);
console.log(`built /for and ${T.length} trade pages`);
