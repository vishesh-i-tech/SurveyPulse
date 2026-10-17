/**
 * PDF Document Generator & Printable Voucher Utility
 * Triggers native Android print-to-PDF engine with zero heavy binary dependencies
 */

const inr = (n) => "₹" + (Number(n) || 0).toLocaleString("en-IN");
const fmtDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt)) return d;
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export function printConsignmentSlip({ consignment, company, surveyor, assignments = [], payments = [] }) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to generate PDF');
    return;
  }

  const baseCharge = Number(consignment.agreedCharge) || 0;
  const additional = (consignment.additionalCharges || []).reduce((acc, a) => acc + (Number(a.amount) || 0), 0);
  const totalCharge = baseCharge + additional;
  const totalReceived = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const pending = Math.max(0, totalCharge - totalReceived);

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>Survey Slip - ${consignment.refId || 'Job'}</title>
        <style>
          body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #20283B; margin: 20px; line-height: 1.5; font-size: 13px; }
          .header { border-bottom: 2px solid #243352; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-start; }
          .title { font-size: 20px; font-weight: 700; color: #243352; }
          .badge { background: #EDE7D8; color: #243352; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; }
          .section { margin-bottom: 16px; }
          .section-title { font-size: 12px; font-weight: 700; color: #5B5A4E; text-transform: uppercase; border-bottom: 1px solid #DAD2BC; padding-bottom: 4px; margin-bottom: 8px; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
          .row { display: flex; justify-content: space-between; padding: 3px 0; }
          .label { color: #5B5A4E; font-weight: 500; }
          .val { font-weight: 600; text-align: right; }
          .box { background: #F5F1E7; border: 1px solid #DAD2BC; border-radius: 8px; padding: 12px; margin-bottom: 14px; }
          .signature-box { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; }
          .sig-line { width: 180px; border-top: 1px solid #20283B; text-align: center; font-size: 11px; font-weight: 600; padding-top: 5px; }
          @media print {
            body { margin: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">SURVEY PULSE</div>
            <div style="font-size: 12px; color: #5B5A4E;">Consignment & Inspection Voucher</div>
          </div>
          <div>
            <span class="badge">${consignment.status || 'New'}</span>
          </div>
        </div>

        <div class="box">
          <div class="grid">
            <div class="row"><span class="label">Reference ID:</span><span class="val">${consignment.refId || '—'}</span></div>
            <div class="row"><span class="label">Received Date:</span><span class="val">${fmtDate(consignment.receivedDate)}</span></div>
            <div class="row"><span class="label">Client Company:</span><span class="val">${company?.name || '—'}</span></div>
            <div class="row"><span class="label">Product / Line:</span><span class="val">${consignment.product || '—'}</span></div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Insured & Inspection Details</div>
          <div class="row"><span class="label">Insured Name:</span><span class="val">${consignment.insuredName || '—'}</span></div>
          <div class="row"><span class="label">Location:</span><span class="val">${consignment.location || '—'}${consignment.state ? ', ' + consignment.state : ''}</span></div>
          <div class="row"><span class="label">Contact Person:</span><span class="val">${consignment.contactPerson || '—'} (${consignment.contactNumber || '—'})</span></div>
        </div>

        <div class="section">
          <div class="section-title">Financial Summary</div>
          <div class="box">
            <div class="row"><span class="label">Agreed Survey Charge:</span><span class="val">${inr(baseCharge)}</span></div>
            ${(consignment.additionalCharges || []).map(a => `
              <div class="row"><span class="label">+ Additional Visit Charge:</span><span class="val">${inr(a.amount)}</span></div>
            `).join('')}
            <div class="row" style="border-top: 1px solid #DAD2BC; margin-top: 6px; padding-top: 6px; font-weight: bold;">
              <span>Total Charge Receivable:</span><span>${inr(totalCharge)}</span>
            </div>
            <div class="row"><span class="label">Total Amount Received:</span><span class="val" style="color: #3F6B4F;">${inr(totalReceived)}</span></div>
            <div class="row" style="font-weight: bold;">
              <span>Balance Pending:</span><span style="color: ${pending > 0 ? '#B23A34' : '#3F6B4F'};">${inr(pending)}</span>
            </div>
          </div>
        </div>

        ${consignment.remarks ? `
          <div class="section">
            <div class="section-title">Observations / Remarks</div>
            <div style="background: #fff; border: 1px solid #DAD2BC; border-radius: 6px; padding: 10px; font-size: 12px;">
              ${consignment.remarks}
            </div>
          </div>
        ` : ''}

        <div class="signature-box">
          <div class="sig-line">Surveyor / Field Representative</div>
          <div class="sig-line">Authorized Signatory / Seal</div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

/**
 * 1-Tap WhatsApp Message Generators
 */
export function openWhatsAppJobShare({ consignment, company, surveyor }) {
  const phone = (surveyor?.whatsapp || surveyor?.mobile || consignment.contactNumber || '').replace(/\D/g, '');
  const msg = [
    `📋 *SURVEY PULSE — JOB DETAILS*`,
    `*Ref ID:* ${consignment.refId || 'N/A'}`,
    `*Client:* ${company?.name || 'Direct'}`,
    `*Insured:* ${consignment.insuredName || 'N/A'}`,
    `*Location:* ${consignment.location || 'N/A'}${consignment.state ? ', ' + consignment.state : ''}`,
    `*Contact:* ${consignment.contactPerson || 'N/A'} (${consignment.contactNumber || 'N/A'})`,
    `*Date:* ${fmtDate(consignment.receivedDate)}`,
    `*Status:* ${consignment.status || 'New'}`,
    consignment.remarks ? `*Remarks:* ${consignment.remarks}` : '',
  ].filter(Boolean).join('\n');

  const url = `https://wa.me/${phone ? (phone.startsWith('91') ? phone : '91' + phone) : ''}?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}
