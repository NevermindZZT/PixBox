const { moveSelectedLayersRandom } = require('./tools/randomize');
const { resizeSelectedLayers } = require('./tools/resize');
const { showAlert } = require('./tools/utils');

function $(id){return document.getElementById(id)}

// UI wiring
window.addEventListener('DOMContentLoaded', ()=>{
  $('randomizeBtn').addEventListener('click', async ()=>{
    const allow = $('allowOverflow').checked;
    try{
      await moveSelectedLayersRandom(allow);
    }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });
  // resize button
  $('resizeBtn').addEventListener('click', async ()=>{
    const mode = document.querySelector('input[name=sizeMode]:checked').value;
    const value = parseFloat($('sizeValue').value);
    try{
      await resizeSelectedLayers(mode, value);
    }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });

  // Workaround: some UXP panels don't toggle radios via label click reliably.
  // Attach click handlers to labels with for= to programmatically toggle the input.
  try{
    const labels = Array.from(document.querySelectorAll('label[for]'));
    labels.forEach(lbl => {
      lbl.addEventListener('click', (ev)=>{
        try{
          const fid = lbl.getAttribute('for');
          const input = document.getElementById(fid);
          if(input && input.type === 'radio'){
            input.checked = true;
            const ch = new Event('change', { bubbles: true });
            input.dispatchEvent(ch);
          }
        }catch(inner){ console.warn('label click handler error', String(inner)); }
      });
    });
  }catch(e){ console.warn('failed to attach label click fix', String(e)); }
});
