/**
 * The frame shared by the small utility pages (Find Study Centre, Downloads):
 * the document head, and a navy hero over a card on a soft background, in
 * the franchise page's colours.
 */

export function PageHead({ title, description }: { title: string; description: string }) {
  return (
    <head>
      <script src="/cms-config.js"></script>
      <script src="/cms.js" defer></script>
      <meta charSet="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="icon" href="/logo.png" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link href={"https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap"} rel="stylesheet" />
      <script src="https://cdn.tailwindcss.com"></script>
      <script src="https://unpkg.com/lucide@latest"></script>
    </head>
  );
}

export const PAGE_CSS = `
body{margin:0;background:#fff;color:#0f172a;font-family:Poppins,system-ui,sans-serif}
.sp-wrap{max-width:1100px;margin:0 auto;padding:0 16px}
.sp-hero{background:linear-gradient(135deg,#0b2350 0%,#132f6b 60%,#1e3a8a 100%);color:#fff;position:relative;overflow:hidden;text-align:center}
.sp-hero::after{content:"";position:absolute;right:-120px;top:-140px;width:380px;height:380px;border-radius:50%;background:rgba(249,115,22,.16)}
.sp-hero .sp-wrap{position:relative;z-index:1;padding-top:56px;padding-bottom:56px}
.sp-eyebrow{display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(249,115,22,.18);color:#fdba74;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
.sp-hero h1{font-size:clamp(28px,4vw,44px);line-height:1.15;font-weight:800;margin:16px 0 10px}
.sp-hero p{color:#d6e0fa;font-size:16px;line-height:1.7;margin:0 auto;max-width:620px}
.sp-body{background:#f5f7fc;padding:48px 0 72px}
.sp-card{background:#fff;border-radius:18px;padding:28px;box-shadow:0 18px 40px rgba(11,35,80,.10)}
.sp-narrow{max-width:620px;margin:0 auto}
.sp-title{margin:0;text-align:center;color:#0b2350;font-size:24px;font-weight:800}
.sp-rule{height:4px;width:90px;margin:12px auto 22px;border-radius:4px;background:linear-gradient(90deg,#f97316,#2563eb)}
.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 24px;border-radius:10px;font:700 15px Poppins,system-ui,sans-serif;text-decoration:none;border:0;cursor:pointer;background:#f97316;color:#fff;box-shadow:0 10px 24px rgba(249,115,22,.28);transition:.2s}
.sp-btn:hover{background:#ea580c}
.sp-btn[disabled]{opacity:.6;cursor:wait}
.sp-btn.navy{background:#0b2350;box-shadow:none}.sp-btn.navy:hover{background:#132f6b}
.sp-btn svg{width:18px;height:18px}
.sp-note{margin:14px 0 0;text-align:center;color:#64748b;font-size:13px}

.fc-form{display:grid;gap:10px}
.fc-form label{font-size:14px;font-weight:700;color:#334155}
.fc-form input{width:100%;box-sizing:border-box;border:2px solid #e2e8f0;border-radius:12px;padding:14px 16px;font:500 16px Poppins,system-ui,sans-serif;text-align:center;outline:none;transition:.2s}
.fc-form input:focus{border-color:#f97316;box-shadow:0 0 0 4px rgba(249,115,22,.15)}
.fc-form .sp-btn{width:100%;margin-top:6px}
.fc-out{max-width:820px;margin:28px auto 0;display:grid;gap:16px}
.fc-alert{border-radius:12px;padding:14px 16px;font-size:14.5px;font-weight:600;text-align:center}
.fc-good{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}
.fc-bad{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca}
.fc-info{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}
.fc-centre{background:#fff;border-radius:16px;box-shadow:0 12px 30px rgba(11,35,80,.08);overflow:hidden;border:1px solid #e8edf7}
.fc-centre header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:#0b2350;color:#fff;padding:16px 20px}
.fc-centre header b{font-size:18px;font-weight:800}
.fc-badge{display:inline-flex;align-items:center;gap:6px;background:#16a34a;color:#fff;border-radius:999px;padding:5px 12px;font-size:12px;font-weight:700}
.fc-code{color:#fdba74;font-size:13px;font-weight:700;letter-spacing:.04em}
.fc-centre table{width:100%;border-collapse:collapse;font-size:14.5px}
.fc-centre th,.fc-centre td{padding:11px 20px;border-bottom:1px solid #f1f5f9;text-align:left;vertical-align:top}
.fc-centre th{width:34%;color:#64748b;font-weight:600;background:#fafbfe}
.fc-centre td a{color:#2563eb;font-weight:600;text-decoration:none}
.fc-actions{display:flex;flex-wrap:wrap;gap:10px;padding:16px 20px}
.fc-actions a{padding:10px 16px;font-size:14px}
.fc-wa{background:#16a34a!important;box-shadow:none!important}

.dl-table{width:100%;border-collapse:separate;border-spacing:0;font-size:15px;overflow:hidden;border-radius:14px}
.dl-table thead th{background:#0b2350;color:#fff;font-weight:700;text-align:left;padding:15px 18px}
.dl-table tbody td{padding:16px 18px;border-bottom:1px solid #eef2f7;vertical-align:middle}
.dl-table tbody tr:nth-child(even) td{background:#fafbfe}
.dl-table .dl-no{width:70px;font-weight:700;color:#0b2350}
.dl-table .dl-name b{display:block;color:#0b2350;font-weight:700}
.dl-table .dl-name small{color:#64748b;font-size:13px}
.dl-table .dl-act{width:190px;text-align:right}
.dl-table .sp-btn{padding:10px 18px;font-size:14px;background:#16a34a;box-shadow:none}
.dl-table .sp-btn:hover{background:#15803d}
.dl-msg{margin-top:14px}
@media (max-width:640px){
  .dl-table thead{display:none}
  .dl-table tbody td{display:block;border:0;padding:6px 16px}
  .dl-table tbody tr{display:block;border-bottom:1px solid #eef2f7;padding:10px 0}
  .dl-table .dl-act{text-align:left;width:auto}
  .fc-centre th{width:40%}
  .fc-centre th,.fc-centre td{padding:10px 14px}
}
`;
