const { photoshop, app, core, showAlert } = require('./utils');

const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;

async function arrangeLayers({ direction = 'horizontal', spacing = 20, align = 'center' } = {}){
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  spacing = Number(spacing) || 0;

  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length === 0){ await showAlert('请先选择一个或多个图层'); return; }

    const doc = app.activeDocument;
    const origSelection = doc ? Array.from(doc.activeLayers) : null;
    const infos = [];

    // gather bounds for all layers
    for(const layer of layers){
      try{
        let left, top, right, bottom;
        if(layer && layer.bounds){
          if(typeof layer.bounds.left === 'number'){
            left = layer.bounds.left; top = layer.bounds.top; right = layer.bounds.right; bottom = layer.bounds.bottom;
          }else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
            left = layer.bounds.left.value; top = layer.bounds.top.value; right = layer.bounds.right.value; bottom = layer.bounds.bottom.value;
          }
        }
        if(!(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom))){
          try{
            const resp = await photoshop.action.batchPlay([
              { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
            ], { synchronousExecution: true });
            const b = resp && resp[0] && resp[0].bounds;
            if(b){ left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom); }
          }catch(e){ console.warn('failed to read bounds for arrange', e); }
        }
        if(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom)){
          infos.push({ layer, left, top, right, bottom, w: right-left, h: bottom-top, cx: (left+right)/2, cy: (top+bottom)/2 });
        }
      }catch(e){ console.warn('error reading layer bounds', e); }
    }

    if(infos.length === 0){ await showAlert('无法读取所选图层边界'); return; }

    // compute reference lines
    const minLeft = Math.min(...infos.map(i=>i.left));
    const maxRight = Math.max(...infos.map(i=>i.right));
    const minTop = Math.min(...infos.map(i=>i.top));
    const maxBottom = Math.max(...infos.map(i=>i.bottom));
    const centerX = (minLeft + maxRight)/2;
    const centerY = (minTop + maxBottom)/2;

    if(direction === 'horizontal'){
      // preserve original layer order (infos built in layer iteration order)
      // start from the leftmost bound to keep items within their combined bounds
      let curX = minLeft;
      for(const info of infos){
        const targetLeft = curX;
        let targetTop;
        if(align === 'start') targetTop = minTop; // top
        else if(align === 'end') targetTop = maxBottom - info.h; // bottom
        else targetTop = centerY - info.h/2; // center

        const dx = targetLeft - info.left;
        const dy = targetTop - info.top;
        try{ if(doc) doc.activeLayers = [info.layer]; }catch(e){}
        try{ await info.layer.translate(dx, dy); }catch(e){
          try{
            // fallback to batchPlay transform for translate
            await photoshop.action.batchPlay([
              { _obj: 'transform', _target:[{_ref:'layer', _id: info.layer._id || info.layer.id}], horizontal: { _unit: 'pixelsUnit', _value: dx }, vertical: { _unit: 'pixelsUnit', _value: dy } }
            ], { synchronousExecution: true });
          }catch(bp){ console.error('arrange translate failed', bp); }
        }
        curX += info.w + spacing;
      }
    }else{
      // vertical — preserve original layer order
      let curY = minTop;
      for(const info of infos){
        const targetTop = curY;
        let targetLeft;
        if(align === 'start') targetLeft = minLeft; // left
        else if(align === 'end') targetLeft = maxRight - info.w; // right
        else targetLeft = centerX - info.w/2; // center

        const dx = targetLeft - info.left;
        const dy = targetTop - info.top;
        try{ if(doc) doc.activeLayers = [info.layer]; }catch(e){}
        try{ await info.layer.translate(dx, dy); }catch(e){
          try{
            await photoshop.action.batchPlay([
              { _obj: 'transform', _target:[{_ref:'layer', _id: info.layer._id || info.layer.id}], horizontal: { _unit: 'pixelsUnit', _value: dx }, vertical: { _unit: 'pixelsUnit', _value: dy } }
            ], { synchronousExecution: true });
          }catch(bp){ console.error('arrange translate failed', bp); }
        }
        curY += info.h + spacing;
      }
    }

    // restore selection
    try{ if(doc && origSelection) doc.activeLayers = origSelection; }catch(e){ }
  }, { commandName: 'PixBox: Arrange Layers' });
}

module.exports = { arrangeLayers };
