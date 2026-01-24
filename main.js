const { moveSelectedLayersRandom } = require('./tools/randomize');
const { resizeSelectedLayers, randomizeResizeSelectedLayers } = require('./tools/resize');
const { rotateSelectedLayers, randomRotateSelectedLayers } = require('./tools/rotate');
const { arrangeLayers } = require('./tools/align');
const { mosaicArrange } = require('./tools/mosaic');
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

  // arrange/distribute button
  $('arrangeBtn').addEventListener('click', async ()=>{
    const dir = document.querySelector('input[name=arrangeDir]:checked').value;
    const spacing = parseFloat($('arrangeSpacing').value);
    const align = $('alignSelectBtn').dataset.value || 'start'; // 'start' | 'center' | 'end'
    try{ await arrangeLayers({ direction: dir, spacing, align }); }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });

  // mosaic / big collage button
  $('mosaicBtn').addEventListener('click', async ()=>{
    try{
      const dir = document.querySelector('input[name=mosaicDir]:checked').value;
      const h = parseFloat($('mosaicHSpacing').value);
      const v = parseFloat($('mosaicVSpacing').value);
      const fill = !!$('mosaicFill').checked;
      await mosaicArrange({ direction: dir, hSpacing: h, vSpacing: v, fillCanvas: fill });
    }catch(e){ console.error(e); await showAlert('操作失败：'+(e && e.message ? e.message : e)); }
  });

  // Custom align select wiring (replaces native select)
  try{
    const alignBtn = $('alignSelectBtn');
    const alignList = $('alignSelectList');
    if(alignBtn && alignList){
      // initialize
      const items = Array.from(alignList.querySelectorAll('li'));
      items.forEach((li, idx) => {
        li.setAttribute('role', 'option');
        if(idx===0){ li.setAttribute('aria-selected', 'true'); alignBtn.dataset.value = li.getAttribute('data-value'); }
        li.addEventListener('click', ()=>{
          items.forEach(x=>x.removeAttribute('aria-selected'));
          li.setAttribute('aria-selected','true');
          const v = li.getAttribute('data-value');
          alignBtn.dataset.value = v;
          alignBtn.textContent = li.textContent;
          alignList.hidden = true;
          alignBtn.setAttribute('aria-expanded','false');
        });
      });

      alignBtn.addEventListener('click', (ev)=>{
        ev.stopPropagation();
        const open = alignBtn.getAttribute('aria-expanded') === 'true';
        if(open){ alignList.hidden = true; alignBtn.setAttribute('aria-expanded','false'); }
        else { alignList.hidden = false; alignBtn.setAttribute('aria-expanded','true'); }
      });

      // close when clicking outside
      document.addEventListener('click', (ev)=>{
        if(!alignList.contains(ev.target) && ev.target !== alignBtn){ alignList.hidden = true; alignBtn.setAttribute('aria-expanded','false'); }
      });
      // close on Escape
      document.addEventListener('keydown', (ev)=>{ if(ev.key === 'Escape'){ alignList.hidden = true; alignBtn.setAttribute('aria-expanded','false'); } });
    }
  }catch(e){ console.warn('failed to init custom align select', String(e)); }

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
