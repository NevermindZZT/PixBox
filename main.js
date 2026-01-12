const { moveSelectedLayersRandom } = require('./tools/randomize');
const { resizeSelectedLayers, randomizeResizeSelectedLayers } = require('./tools/resize');
const { rotateSelectedLayers, randomRotateSelectedLayers } = require('./tools/rotate');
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

  // random size button
  $('randomSizeBtn').addEventListener('click', async ()=>{
    const mode = document.querySelector('input[name=sizeMode]:checked').value;
    const minV = parseFloat($('minSize').value);
    const maxV = parseFloat($('maxSize').value);
    try{
      await randomizeResizeSelectedLayers(mode, minV, maxV);
    }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });

  // rotate buttons
  $('rotateBtn').addEventListener('click', async ()=>{
    const angle = parseFloat($('rotateAngle').value);
    try{ await rotateSelectedLayers(angle); }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });
  $('randomRotateBtn').addEventListener('click', async ()=>{
    const minA = parseFloat($('rotateMin').value);
    const maxA = parseFloat($('rotateMax').value);
    try{ await randomRotateSelectedLayers(minA, maxA); }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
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
  // Initialize collapsible tool headers: toggle .collapsed and aria-expanded
  try{
    const headers = Array.from(document.querySelectorAll('.tool .tool-header'));
    headers.forEach(h => {
      const parent = h.parentElement;
      const content = parent.querySelector('.tool-content');
      const setExpanded = (expanded) => {
        if(expanded){
          parent.classList.remove('collapsed');
          h.setAttribute('aria-expanded', 'true');
          if(content) content.style.display = '';
        }else{
          parent.classList.add('collapsed');
          h.setAttribute('aria-expanded', 'false');
          if(content) content.style.display = 'none';
        }
      };
      // Default: collapsed unless explicitly asked to be open via data-default-open
      const wantOpen = parent.hasAttribute('data-default-open');
      setExpanded(Boolean(wantOpen));
      h.addEventListener('click', ()=> setExpanded(parent.classList.contains('collapsed')));
      h.addEventListener('keydown', (ev)=>{ if(ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setExpanded(parent.classList.contains('collapsed')); } });
    });
  }catch(e){ console.warn('failed to initialize collapsible headers', String(e)); }
});
