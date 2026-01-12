const { photoshop, app, core, showAlert } = require('./utils');

async function resizeSelectedLayers(mode, valuePx){
  console.log('resizeSelectedLayers start', { mode, valuePx });
  if(!app.activeDocument){ await showAlert('未打开文档'); return; }
  if(valuePx<=0){ await showAlert('请输入有效尺寸'); return; }

  await core.executeAsModal(async ()=>{
    const layers = app.activeDocument.activeLayers;
    if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

    const errors = [];
    const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;

    // Quick mode threshold: prefer DOM operations and avoid batchPlay when selection is large
    const QUICK_THRESHOLD = 20;
    const quickMode = layers.length > QUICK_THRESHOLD;
    if(quickMode) console.log('resize: quickMode enabled (DOM-first) for large selection', { count: layers.length });

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    for(const layer of layers){
      try{
        // read bounds robustly (UnitValue or numeric)
        let left, top, right, bottom;
        try{
          if(layer && layer.bounds){
            if(typeof layer.bounds.left === 'number'){
              left = layer.bounds.left; top = layer.bounds.top; right = layer.bounds.right; bottom = layer.bounds.bottom;
            }else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
              left = layer.bounds.left.value; top = layer.bounds.top.value; right = layer.bounds.right.value; bottom = layer.bounds.bottom.value;
            }
          }
        }catch(e){ /* ignore */ }

        if(!(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom))){
          if(!quickMode){
            try{
              const getResp = await photoshop.action.batchPlay([
                { _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
              ], {synchronousExecution: true});
              const b = getResp && getResp[0] && getResp[0].bounds;
              if(b){ left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom); }
            }catch(e){ console.warn('failed to read bounds for resize', e); }
          }else{
            // Skip layer in quick mode if bounds cannot be read from DOM
            errors.push({layer: layer.name || layer.id, error: 'missing DOM bounds in quick mode'});
            continue;
          }
        }

        const lw = (Number.isFinite(right) && Number.isFinite(left)) ? right - left : NaN;
        const lh = (Number.isFinite(bottom) && Number.isFinite(top)) ? bottom - top : NaN;
        if(lw===0 || lh===0) continue;

        const scalePercent = (mode === 'width') ? (valuePx / lw) * 100 : (valuePx / lh) * 100;
        if(!Number.isFinite(scalePercent) || scalePercent <= 0){
          errors.push({layer: layer.name || layer.id, error: 'invalid scale', scalePercent});
          continue;
        }

        // Prefer DOM scale
        let did = false;
        if(typeof layer.scale === 'function'){
          try{
            await layer.scale(scalePercent, scalePercent);
            did = true;
          }catch(e){
            console.warn('layer.scale failed, will fallback if allowed', layer.name || layer.id, String(e));
          }
        }

        if(!did){
          if(quickMode){
            // avoid expensive batchPlay per-layer when in quick mode
            errors.push({layer: layer.name || layer.id, error: 'skipped batchPlay in quick mode'});
            continue;
          }
          // fallback to batchPlay for this layer
          try{
            await photoshop.action.batchPlay([
              {
                _obj: 'transform',
                _target: [{_ref: 'layer', _id: layer._id || layer.id}],
                horizontalScale: { _unit: 'percentUnit', _value: scalePercent },
                verticalScale: { _unit: 'percentUnit', _value: scalePercent }
              }
            ], {synchronousExecution: true});
          }catch(bpErr){
            console.error('batchPlay transform failed', String(bpErr));
            errors.push({layer: layer.name || layer.id, error: String(bpErr)});
          }
        }

        // yield occasionally to reduce jank on very large selections
        if(quickMode && Math.random() < 0.02) await sleep(8);

      }catch(err){
        console.error('resize layer failed', err);
        errors.push({layer: layer.name || layer.id, error: String(err)});
      }
    }
    if(errors.length>0){
      await showAlert('部分图层缩放失败，查看控制台或贴给我错误信息。');
      console.log('resize errors:', errors);
    }
  }, {commandName: 'PixBox: Resize Layers'});
}

module.exports = { resizeSelectedLayers };
