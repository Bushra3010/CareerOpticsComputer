import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import WhatsappWidget from "../components/WhatsappWidget";
import { BRAND, REGISTRATIONS } from "../components/brand";
import { PAGE_CSS, PageHead } from "../components/StudyPage";
import js_downloads from "../behaviour/downloads.js?raw";
import js_c1268ab4 from "../behaviour/c1268ab4.js?raw";

/** What the prospectus prints about the academy, beside the live course list. */
const PROSPECTUS = JSON.stringify({
  brand: BRAND,
  registrations: REGISTRATIONS.map((r) => ({ title: r.title, authority: r.authority, label: r.label, value: r.value })),
}).replace(/</g, "\\u003c");

/** downloads.html — the prospectus and the franchise proposal. */
export default function PageDownloads() {
  return (
    <html lang="en">
      <PageHead
        title={`Downloads | Prospectus & Franchise Proposal | ${BRAND.name}`}
        description={`Download the ${BRAND.name} prospectus with every course, and the franchise proposal for opening a study centre.`}
      />
      <body>
        <SiteHeader />
        <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
        <section className="sp-hero">
          <div className="sp-wrap">
            <span className="sp-eyebrow">Downloads</span>
            <h1>Important Downloads</h1>
            <p>The academy's prospectus and the franchise proposal, free to download and share.</p>
          </div>
        </section>

        <section id="downloads" className="sp-body">
          <div className="sp-wrap">
            <div className="sp-card">
              <h2 className="sp-title">Important Download</h2>
              <div className="sp-rule" />
              <table className="dl-table">
                <thead>
                  <tr><th>Sr. No.</th><th>Name</th><th className="dl-act">Download</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="dl-no">1</td>
                    <td className="dl-name"><b>Prospectus</b><small>Every course with its duration, and how to take admission.</small></td>
                    <td className="dl-act"><button type="button" className="sp-btn" data-prospectus>Download</button></td>
                  </tr>
                  <tr>
                    <td className="dl-no">2</td>
                    <td className="dl-name"><b>Franchise Proposal</b><small>What a study centre gets, what it needs, and how to apply.</small></td>
                    <td className="dl-act"><a className="sp-btn" href="/downloads/career-optics-franchise-proposal.pdf" download>Download</a></td>
                  </tr>
                </tbody>
              </table>
              <div className="dl-msg" data-msg aria-live="polite"></div>
            </div>
          </div>
        </section>

        <SiteFooter />
        <WhatsappWidget />
        <script id="prospectus-data" type="application/json" dangerouslySetInnerHTML={{ __html: PROSPECTUS }} />
        <script dangerouslySetInnerHTML={{ __html: js_c1268ab4 }} />
        <script dangerouslySetInnerHTML={{ __html: js_downloads }} />
        <script dangerouslySetInnerHTML={{ __html: `document.addEventListener("DOMContentLoaded",function(){if(window.lucide)lucide.createIcons()});` }} />
      </body>
    </html>
  );
}
