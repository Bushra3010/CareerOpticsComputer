import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import WhatsappWidget from "../components/WhatsappWidget";
import js_find_centre from "../behaviour/find-centre.js?raw";
import js_c1268ab4 from "../behaviour/c1268ab4.js?raw";
import { PAGE_CSS, PageHead } from "../components/StudyPage";

/** find-centre.html — look up an authorised study centre by its code, name or city. */
export default function PageFindCentre() {
  return (
    <html lang="en">
      <PageHead
        title="Find Study Centre | Career Optics Computer Academy"
        description="Check whether a computer centre is an authorised Career Optics study centre. Search by centre code, name, city, district or PIN code."
      />
      <body>
        <SiteHeader />
        <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
        <section className="sp-hero">
          <div className="sp-wrap">
            <span className="sp-eyebrow">Study Centre</span>
            <h1>Find Study Centre</h1>
            <p>Check that a centre is an authorised Career Optics study centre, and find its address and contact.</p>
          </div>
        </section>

        <section id="findCentre" className="sp-body">
          <div className="sp-wrap">
            <div className="sp-card sp-narrow">
              <h2 className="sp-title">Search a centre</h2>
              <div className="sp-rule" />
              <form className="fc-form" autoComplete="off">
                <label htmlFor="fc-query">Centre code, name, city or PIN code</label>
                <input id="fc-query" name="q" placeholder="e.g. COCA-ARA-001 or Ara" required minLength={3} />
                <button type="submit" className="sp-btn">Search</button>
              </form>
              <p className="sp-note">Don't know the code? Search by the centre's name, city, district or PIN code.</p>
            </div>
            <div className="fc-out" data-out aria-live="polite"></div>
          </div>
        </section>

        <SiteFooter />
        <WhatsappWidget />
        <script dangerouslySetInnerHTML={{ __html: js_c1268ab4 }} />
        <script dangerouslySetInnerHTML={{ __html: js_find_centre }} />
        <script dangerouslySetInnerHTML={{ __html: `document.addEventListener("DOMContentLoaded",function(){if(window.lucide)lucide.createIcons()});` }} />
      </body>
    </html>
  );
}
