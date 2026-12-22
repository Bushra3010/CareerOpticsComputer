/* ==========================
   FIND STUDY CENTRE
   A centre code, name, city, district or PIN code, looked up through the
   database's public_find_centre() (supabase/schema/find-centre.sql). Until
   that function exists, a code is still found through public_branch_site(),
   which knows a centre by the site link made from its code.
   Everything from the database is escaped before it is shown.
========================== */

(function(){

    var root = document.getElementById('findCentre');
    if(!root) return;
    var form = root.querySelector('form');
    var input = root.querySelector('#fc-query');
    var out = root.querySelector('[data-out]');
    var button = form.querySelector('button');

    function cfg(){ return window.CMS_CONFIG || {}; }

    function esc(v){
        return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){
            return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
        });
    }

    function rpc(fn, body){
        var c = cfg();
        if(!c.url || !c.key) return Promise.reject(new Error('offline'));
        return fetch(c.url + '/rest/v1/rpc/' + fn, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: c.key, Authorization: 'Bearer ' + c.key },
            body: JSON.stringify(body)
        }).then(function(res){
            if(res.status === 404) { var e = new Error('missing'); e.missing = true; throw e; }
            if(!res.ok) throw new Error('HTTP ' + res.status);
            return res.json();
        });
    }

    function slugify(text){
        return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
    }

    /* public_branch_site() answers in its own shape; make it look like a search hit. */
    function fromSite(site){
        return {
            name: site.branchName || site.name, code: site.code, exact: true,
            phone: site.phone, whatsapp: site.whatsapp, email: site.email,
            director: site.director, establishedYear: site.establishedYear,
            slug: site.slug, address: site.address
        };
    }

    function search(q){
        return rpc('public_find_centre', { p_query: q }).catch(function(err){
            if(!err.missing) throw err;
            var slug = slugify(q);
            if(!slug) return [];
            return rpc('public_branch_site', { p_slug: slug, p_host: null }).then(function(site){
                return site && site.code && site.code.toUpperCase() === q.toUpperCase() ? [fromSite(site)] : [];
            });
        });
    }

    function digits(v){ return String(v || '').replace(/\D/g, ''); }
    function waLink(n){
        var d = digits(n).replace(/^0+/, '');
        if(d.length === 10) d = '91' + d;
        return d.length >= 11 ? 'https://wa.me/' + d : '';
    }
    function safeUrl(u){ return /^https:\/\//i.test(String(u || '')) ? String(u) : ''; }

    function card(c){
        var a = c.address || {};
        var place = [a.street, a.city, a.district, a.state].filter(Boolean).join(', ') + (a.pincode ? ' – ' + a.pincode : '');
        var rows = [
            ['Centre name', esc(c.name)],
            ['Centre code', esc(c.code)],
            ['Director', esc(c.director)],
            ['Address', esc(place)],
            ['Phone', c.phone ? '<a href="tel:' + esc(digits(c.phone)) + '">' + esc(c.phone) + '</a>' : ''],
            ['Email', c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : ''],
            ['Established', esc(c.establishedYear)]
        ].filter(function(r){ return r[1]; });
        var wa = waLink(c.whatsapp || c.phone);
        var map = safeUrl(a.mapLink);
        var actions = [
            c.slug ? '<a class="sp-btn navy" href="/c/' + encodeURIComponent(c.slug) + '">Visit centre website</a>' : '',
            wa ? '<a class="sp-btn fc-wa" href="' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp</a>' : '',
            map ? '<a class="sp-btn" href="' + esc(map) + '" target="_blank" rel="noopener">Directions</a>' : ''
        ].join('');
        return '<article class="fc-centre">' +
            '<header><div><b>' + esc(c.name) + '</b><div class="fc-code">Code: ' + esc(c.code) + '</div></div>' +
            '<span class="fc-badge">&#10003; Authorised Study Centre</span></header>' +
            '<table>' + rows.map(function(r){ return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</table>' +
            (actions ? '<div class="fc-actions">' + actions + '</div>' : '') +
            '</article>';
    }

    function show(q, list){
        if(!list || !list.length){
            out.innerHTML = '<div class="fc-alert fc-bad">No authorised centre found for “' + esc(q) + '”. Check the code, or call the head office to confirm.</div>';
            return;
        }
        var exact = list.filter(function(c){ return c.exact; });
        var head = exact.length
            ? '<div class="fc-alert fc-good">This is an authorised Career Optics study centre.</div>'
            : '<div class="fc-alert fc-info">' + list.length + ' centre' + (list.length === 1 ? '' : 's') + ' found for “' + esc(q) + '”.</div>';
        out.innerHTML = head + (exact.length ? exact : list).map(card).join('');
    }

    function run(q){
        q = String(q || '').trim();
        if(q.length < 3){ out.innerHTML = '<div class="fc-alert fc-bad">Type at least 3 letters or the full centre code.</div>'; return; }
        button.disabled = true;
        out.innerHTML = '<div class="fc-alert fc-info">Searching…</div>';
        search(q).then(function(list){ show(q, list); }).catch(function(){
            out.innerHTML = '<div class="fc-alert fc-bad">Could not search right now. Please try again in a moment.</div>';
        }).then(function(){ button.disabled = false; });
    }

    form.addEventListener('submit', function(e){
        e.preventDefault();
        var q = input.value.trim();
        if(history.replaceState) history.replaceState(null, '', '?code=' + encodeURIComponent(q));
        run(q);
    });

    /* A link like find-centre.html?code=COCA-ARA-001 searches straight away. */
    var start = new URLSearchParams(location.search).get('code');
    if(start){ input.value = start; run(start); }

})();
