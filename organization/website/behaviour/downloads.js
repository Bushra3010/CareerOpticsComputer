/* ==========================
   DOWNLOADS
   The prospectus is drawn here, in the visitor's browser, from the courses
   the head office lists on the website (public_courses(), the same list as
   computer-course.html), so it never goes out of date. The franchise
   proposal is a plain file under /downloads/.
========================== */

(function(){

    var root = document.getElementById('downloads');
    if(!root) return;
    var button = root.querySelector('[data-prospectus]');
    var msg = root.querySelector('[data-msg]');
    var info = {};
    try { info = JSON.parse(document.getElementById('prospectus-data').textContent || '{}'); } catch(e) {}
    var brand = info.brand || {};

    var JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';

    function say(text, bad){
        msg.innerHTML = text ? '<div class="fc-alert ' + (bad ? 'fc-bad' : 'fc-info') + '"></div>' : '';
        if(text) msg.firstChild.textContent = text;
    }

    function loadScript(src){
        return new Promise(function(resolve, reject){
            if(window.jspdf) return resolve();
            var s = document.createElement('script');
            s.src = src; s.onload = resolve; s.onerror = function(){ reject(new Error('script')); };
            document.head.appendChild(s);
        });
    }

    function courses(){
        var c = window.CMS_CONFIG || {};
        if(!c.url || !c.key) return Promise.resolve([]);
        return fetch(c.url + '/rest/v1/rpc/public_courses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: c.key, Authorization: 'Bearer ' + c.key },
            body: '{}'
        }).then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; });
    }

    function logo(){
        return fetch('/logo.png').then(function(r){ return r.ok ? r.blob() : null; }).then(function(b){
            if(!b) return null;
            return new Promise(function(resolve){
                var fr = new FileReader();
                fr.onload = function(){ resolve(fr.result); };
                fr.onerror = function(){ resolve(null); };
                fr.readAsDataURL(b);
            });
        }).catch(function(){ return null; });
    }

    /* The PDF's built-in font is Latin-1 only. */
    function clean(v){
        return String(v == null ? '' : v)
            .replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
            .replace(/\u2022/g, '|').replace(/\u20b9/g, 'Rs. ').replace(/[^\x00-\xff]/g, '').replace(/\s+/g, ' ').trim();
    }

    function duration(value, unit){
        var v = Number(value);
        if(!v) return '-';
        var u = String(unit || 'MONTHS').toLowerCase().replace(/s$/, '');
        return v + ' ' + u + (v === 1 ? '' : 's');
    }

    function category(c){
        var t = String(c || 'Other').replace(/_/g, ' ').toLowerCase();
        return t.replace(/\b\w/g, function(m){ return m.toUpperCase(); });
    }

    var NAVY = [11, 35, 80], ORANGE = [249, 115, 22], INK = [15, 23, 42], MUTED = [100, 116, 139];

    function build(list, mark){
        var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
        var W = 210, H = 297, M = 16;
        var year = new Date().getFullYear();

        function footer(){
            doc.setDrawColor(226, 232, 240); doc.line(M, H - 16, W - M, H - 16);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
            doc.text(clean(brand.name + '  |  ' + (brand.phone || '') + '  |  ' + (brand.email || '')), W / 2, H - 10, { align: 'center' });
        }
        function band(title){
            doc.setFillColor.apply(doc, NAVY); doc.rect(0, 0, W, 26, 'F');
            doc.setFillColor.apply(doc, ORANGE); doc.rect(0, 26, W, 1.6, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(255, 255, 255);
            doc.text(clean(title), M, 16.5);
            doc.setFontSize(9); doc.setTextColor(253, 186, 116);
            doc.text(clean(brand.name), W - M, 16.5, { align: 'right' });
        }

        /* ---- Cover ---- */
        doc.setFillColor.apply(doc, NAVY); doc.rect(0, 0, W, 128, 'F');
        doc.setFillColor.apply(doc, ORANGE); doc.rect(0, 128, W, 2.5, 'F');
        if(mark){
            try {
                doc.setFillColor(255, 255, 255); doc.roundedRect(W / 2 - 19, 20, 38, 38, 6, 6, 'F');
                doc.addImage(mark, 'PNG', W / 2 - 16, 23, 32, 32);
            } catch(e) {}
        }
        doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(23);
        doc.text(clean(brand.name).toUpperCase(), W / 2, 76, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(214, 224, 250);
        doc.text(clean(brand.tagline), W / 2, 85, { align: 'center' });
        doc.setFillColor.apply(doc, ORANGE); doc.roundedRect(W / 2 - 34, 96, 68, 14, 7, 7, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(255, 255, 255);
        doc.text('PROSPECTUS ' + year, W / 2, 105.3, { align: 'center' });

        var y = 146;
        doc.setTextColor.apply(doc, NAVY); doc.setFontSize(14); doc.text('About the Academy', M, y);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, INK);
        var about = clean(brand.name + ' is run by ' + (brand.company || brand.name) + '. We teach job-ready computer, accounting, ' +
            'design, programming and vocational skills through our own centre and authorised study centres, with certificates ' +
            'that anyone can verify online on our website. ' + (brand.motto ? brand.motto + '.' : ''));
        var lines = doc.splitTextToSize(about, W - 2 * M);
        doc.text(lines, M, y + 8); y += 10 + lines.length * 5.2;

        var regs = info.registrations || [];
        if(regs.length){
            y += 4;
            doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor.apply(doc, NAVY);
            doc.text('Registrations & Recognition', M, y); y += 7;
            regs.forEach(function(r){
                if(y > H - 40) return;
                doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, INK);
                doc.text(clean(r.title), M + 4, y);
                doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, MUTED);
                doc.text(clean(r.authority + (r.value ? '  |  ' + r.label + ': ' + r.value : '')), M + 4, y + 4.6);
                doc.setFillColor.apply(doc, ORANGE); doc.circle(M + 1, y - 1.2, 0.9, 'F');
                y += 10.5;
            });
        }

        y = Math.max(y + 4, H - 52);
        doc.setFillColor(245, 247, 252); doc.roundedRect(M, y, W - 2 * M, 30, 4, 4, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor.apply(doc, NAVY);
        doc.text('Head Office', M + 6, y + 8);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
        doc.text(doc.splitTextToSize(clean(brand.address), W - 2 * M - 12), M + 6, y + 14);
        doc.text(clean('Phone: ' + [brand.phone, brand.altPhone].filter(Boolean).join(', ') + '   |   Email: ' + (brand.email || '')), M + 6, y + 25);
        footer();

        /* ---- Courses ---- */
        doc.addPage(); band('Our Courses');
        y = 38;
        /* Eligibility only when the head office has written some down. */
        var withElig = list.some(function(c){ return c.eligibility; });
        var cols = withElig
            ? [{ t: 'Code', w: 22 }, { t: 'Course', w: 84 }, { t: 'Duration', w: 26 }, { t: 'Eligibility', w: W - 2 * M - 132 }]
            : [{ t: 'Code', w: 26 }, { t: 'Course', w: 120 }, { t: 'Duration', w: W - 2 * M - 146 }];
        function head(){
            doc.setFillColor.apply(doc, NAVY); doc.rect(M, y, W - 2 * M, 8, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
            var x = M; cols.forEach(function(c){ doc.text(c.t, x + 2.5, y + 5.4); x += c.w; });
            y += 8;
        }
        var groups = {};
        list.forEach(function(c){ var k = category(c.category); (groups[k] = groups[k] || []).push(c); });
        var names = Object.keys(groups).sort();
        if(!names.length){
            doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor.apply(doc, INK);
            doc.text('Please visit our website or call the head office for the current course list.', M, y + 6);
        }
        names.forEach(function(name){
            if(y > H - 50){ footer(); doc.addPage(); band('Our Courses (continued)'); y = 38; }
            doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor.apply(doc, ORANGE);
            doc.text(clean(name), M, y + 2); y += 5;
            head();
            groups[name].forEach(function(c, i){
                var cells = [clean(c.code || '-'), clean(c.name), duration(c.durationValue, c.durationUnit)];
                if(withElig) cells.push(clean(c.eligibility || '-'));
                doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
                var wrapped = cells.map(function(t, j){ return doc.splitTextToSize(t, cols[j].w - 5); });
                var h = Math.max.apply(null, wrapped.map(function(w){ return w.length; })) * 4.2 + 3.6;
                if(y + h > H - 22){ footer(); doc.addPage(); band('Our Courses (continued)'); y = 38; head(); }
                if(i % 2){ doc.setFillColor(250, 251, 254); doc.rect(M, y, W - 2 * M, h, 'F'); }
                doc.setDrawColor(238, 242, 247); doc.line(M, y + h, W - M, y + h);
                var x = M;
                wrapped.forEach(function(w, j){
                    doc.setFont('helvetica', j === 1 ? 'bold' : 'normal');
                    doc.setTextColor.apply(doc, j === 1 ? NAVY : INK);
                    doc.text(w, x + 2.5, y + 5); x += cols[j].w;
                });
                y += h;
            });
            y += 7;
        });

        /* ---- Admission ---- */
        if(y > H - 90){ footer(); doc.addPage(); band('Admission'); y = 40; }
        else { y += 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor.apply(doc, NAVY); doc.text('How to Take Admission', M, y); y += 8; }
        var steps = [
            'Choose your course from this prospectus or from our website.',
            'Visit the head office or any authorised study centre (find one on our website under Find Study Centre), or apply online.',
            'Bring a passport-size photo, Aadhaar card and your last mark sheet.',
            'Pay the admission fee and receive your enrollment number and student login.',
            'After the exam, verify your result and certificate online with your enrollment number.'
        ];
        steps.forEach(function(s, i){
            doc.setFillColor.apply(doc, ORANGE); doc.circle(M + 3, y - 1.3, 3, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(255, 255, 255);
            doc.text(String(i + 1), M + 3, y, { align: 'center' });
            doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, INK);
            var l = doc.splitTextToSize(s, W - 2 * M - 12);
            doc.text(l, M + 10, y); y += l.length * 5.2 + 4;
        });
        footer();

        doc.save('career-optics-prospectus.pdf');
    }

    function prospectus(){
        button.disabled = true;
        var label = button.textContent;
        button.textContent = 'Preparing…';
        say('Preparing the prospectus with the latest courses…');
        Promise.all([loadScript(JSPDF), courses(), logo()]).then(function(r){
            build(Array.isArray(r[1]) ? r[1] : [], r[2]);
            say('');
        }).catch(function(){
            say('Could not prepare the prospectus right now. Please try again, or call us on ' + (brand.phone || 'the head office') + '.', true);
        }).then(function(){ button.disabled = false; button.textContent = label; });
    }

    button.addEventListener('click', prospectus);

    /* The navbar's Download > Prospectus lands here with ?file=prospectus. */
    if(new URLSearchParams(location.search).get('file') === 'prospectus') prospectus();

})();
