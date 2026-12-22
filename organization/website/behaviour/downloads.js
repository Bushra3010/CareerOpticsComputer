/* ==========================
   DOWNLOADS
   Both files are plain PDFs under /downloads/. An older link,
   downloads.html?file=prospectus, still starts the prospectus.
========================== */

(function(){
    if(new URLSearchParams(location.search).get('file') !== 'prospectus') return;
    var link = document.querySelector('#downloads a[href*="prospectus"]');
    if(link) link.click();
})();
