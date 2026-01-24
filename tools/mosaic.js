const { photoshop, app, core, showAlert } = require('./utils');

const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;

async function mosaicArrange({ direction = 'horizontal', hSpacing = 20, vSpacing = 20, fillCanvas = false } = {}){
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  hSpacing = Number(hSpacing) || 0;
  vSpacing = Number(vSpacing) || 0;
  fillCanvas = Boolean(fillCanvas);

  async function readLayerBounds(layer){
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
        }catch(e){ console.warn('failed to read bounds (post-scale)', e); }
      }
      if(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom)){
        return { left, top, right, bottom, w: right-left, h: bottom-top };
      }
    }catch(e){ console.warn('readLayerBounds error', e); }
    return null;
  }

  await core.executeAsModal(async ()=>{
    const doc = app.activeDocument;
    const layers = doc.activeLayers;
    if(!layers || layers.length === 0){ await showAlert('请先选择一个或多个图层'); return; }

    const origSelection = Array.from(doc.activeLayers);
    const infos = [];

    // gather bounds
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
          }catch(e){ console.warn('failed to read bounds for mosaic', e); }
        }
        if(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom)){
          infos.push({ layer, left, top, right, bottom, w: right-left, h: bottom-top });
        }
      }catch(e){ console.warn('error reading layer bounds for mosaic', e); }
    }

    if(infos.length === 0){ await showAlert('无法读取所选图层边界'); return; }

    // get document size in pixels
    let docW = doc.width, docH = doc.height;
    if(docW && typeof docW.value === 'number') docW = docW.value; else if(typeof docW === 'number') docW = docW;
    if(docH && typeof docH.value === 'number') docH = docH.value; else if(typeof docH === 'number') docH = docH;
    docW = Number(docW) || 0; docH = Number(docH) || 0;

    // layout
    if(direction === 'horizontal'){
      let curX = 0; let curY = 0; let rowHeight = 0;
      for(const info of infos){
        // compute remaining width; if fillCanvas is true and remaining is smaller than item,
        // do NOT wrap — allow the item to be placed and partially overflow the canvas.
        const remainingWidth = docW - curX;
        const preventWrap = fillCanvas && remainingWidth > 0 && remainingWidth < info.w;
        // wrap to next row if exceeding width (unless prevented by fillCanvas)
        if(!preventWrap && curX > 0 && (curX + info.w) > docW){
          curX = 0;
          curY += rowHeight + vSpacing;
          rowHeight = 0;
        }

        const targetLeft = curX;
        const targetTop = curY;
        const dx = targetLeft - info.left;
        const dy = targetTop - info.top;
        try{ doc.activeLayers = [info.layer]; }catch(e){}
        try{ await info.layer.translate(dx, dy); }catch(e){
          try{
            await photoshop.action.batchPlay([
              { _obj: 'transform', _target:[{_ref:'layer', _id: info.layer._id || info.layer.id}], horizontal: { _unit: 'pixelsUnit', _value: dx }, vertical: { _unit: 'pixelsUnit', _value: dy } }
            ], { synchronousExecution: true });
          }catch(bp){ console.error('mosaic translate failed', bp); }
        }

        rowHeight = Math.max(rowHeight, info.h);
        curX += info.w + hSpacing;
      }
    }else{
      // vertical fill: column-wise top->bottom, wrap to next column when exceed docH
      let curX = 0; let curY = 0; let colWidth = 0;
      for(const info of infos){
        const remainingHeight = docH - curY;
        const preventWrap = fillCanvas && remainingHeight > 0 && remainingHeight < info.h;

        if(!preventWrap && curY > 0 && (curY + info.h) > docH){
          curY = 0;
          curX += colWidth + hSpacing;
          colWidth = 0;
        }

        const targetLeft = curX;
        const targetTop = curY;
        const dx = targetLeft - info.left;
        const dy = targetTop - info.top;
        try{ doc.activeLayers = [info.layer]; }catch(e){}
        try{ await info.layer.translate(dx, dy); }catch(e){
          try{
            await photoshop.action.batchPlay([
              { _obj: 'transform', _target:[{_ref:'layer', _id: info.layer._id || info.layer.id}], horizontal: { _unit: 'pixelsUnit', _value: dx }, vertical: { _unit: 'pixelsUnit', _value: dy } }
            ], { synchronousExecution: true });
          }catch(bp){ console.error('mosaic translate failed', bp); }
        }

        colWidth = Math.max(colWidth, info.w);
        curY += info.h + vSpacing;
      }
    }

    // restore selection
    try{ if(origSelection) doc.activeLayers = origSelection; }catch(e){ }
  }, { commandName: 'PixBox: Mosaic Arrange' });
}

module.exports = { mosaicArrange };
