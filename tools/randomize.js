const { photoshop, app, core, showAlert } = require('./utils');

async function moveSelectedLayersRandom(allowOverflow){
	console.log('moveSelectedLayersRandom start', { allowOverflow, doc: app.activeDocument ? app.activeDocument.name : null });
	if(!app.activeDocument){ await showAlert('未打开文档'); return; }

	await core.executeAsModal(async ()=>{
		const doc = app.activeDocument;
		const toNum = v => {
			if (Number.isFinite(v)) return Number(v);
			try{
				if (v && typeof v === 'object' && v.value !== undefined) return Number(v.value);
				const n = Number(String(v));
				return Number.isFinite(n) ? n : NaN;
			}catch(e){ return NaN; }
		};
		const docW = toNum(doc.width);
		const docH = toNum(doc.height);
		if(!Number.isFinite(docW) || !Number.isFinite(docH)){
			console.warn('document width/height invalid', { width: doc.width, height: doc.height });
		}
		const layers = doc.activeLayers;
		if(!layers || layers.length===0){ await showAlert('请先选择一个或多个图层'); return; }

		const errors = [];
		console.log('moveSelectedLayersRandom layers', { count: layers.length, names: layers.map(l=>l && l.name) });

		for(const layer of layers){
			console.log('processing layer start', { name: layer && layer.name, id: layer && (layer._id || layer.id) });
			try{
				try{
					console.log('layer metadata', {
						kind: layer.kind,
						locked: layer.locked,
						isBackground: layer.isBackgroundLayer,
						visible: layer.visible,
						opacity: layer.opacity,
						smartObject: !!layer.smartObject
					});
				}catch(metaErr){ console.log('could not read layer metadata', String(metaErr)); }

				// get bounds (try DOM bounds first, fallback to batchPlay get)
				let left, top, right, bottom;
				try{
					if(layer && layer.bounds){
						// support UnitValue-like or numeric
						if(typeof layer.bounds.left === 'number'){
							left = layer.bounds.left; top = layer.bounds.top; right = layer.bounds.right; bottom = layer.bounds.bottom;
						}else if(layer.bounds.left && typeof layer.bounds.left.value === 'number'){
							left = layer.bounds.left.value; top = layer.bounds.top.value; right = layer.bounds.right.value; bottom = layer.bounds.bottom.value;
						}
					}
				}catch(e){ /* ignore */ }

				if(!(Number.isFinite(left) && Number.isFinite(top) && Number.isFinite(right) && Number.isFinite(bottom))){
					try{
						console.log('bounds missing or invalid, fetching via batchPlay', { id: layer._id || layer.id });
						const getResp = await photoshop.action.batchPlay([
							{ _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }
						], {synchronousExecution: true});
						const b = getResp && getResp[0] && getResp[0].bounds;
						if(b){
							const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;
							left = pick(b.left); top = pick(b.top); right = pick(b.right); bottom = pick(b.bottom);
							console.log('got bounds from batchPlay', { left, top, right, bottom });
						}
					}catch(e){ console.error('failed to fetch bounds via batchPlay', e); }
				}

				// normalize numeric bounds
				left = Number(left);
				top = Number(top);
				right = Number(right);
				bottom = Number(bottom);

				const lw = (Number.isFinite(right) && Number.isFinite(left)) ? right - left : NaN;
				const lh = (Number.isFinite(bottom) && Number.isFinite(top)) ? bottom - top : NaN;

				if (!Number.isFinite(lw) || !Number.isFinite(lh)){
					console.log('invalid layer bounds, skipping move', { name: layer && layer.name, id: layer && (layer._id || layer.id), lw, lh });
					errors.push({layer: layer.name || layer.id, error: 'invalid bounds'});
					continue;
				}

				// target position
				const xMin = 0 - (allowOverflow ? lw : 0);
				const yMin = 0 - (allowOverflow ? lh : 0);
				const xMax = docW - (allowOverflow ? 0 : lw);
				const yMax = docH - (allowOverflow ? 0 : lh);
				const tx = Math.random()*(xMax - xMin) + xMin;
				const ty = Math.random()*(yMax - yMin) + yMin;
				const dx = Number(tx) - Number(left);
				const dy = Number(ty) - Number(top);

				// guard: if dx/dy not finite, log details and skip
				if(!Number.isFinite(dx) || !Number.isFinite(dy)){
					console.warn('calculated dx/dy invalid — skipping layer', { name: layer && layer.name, id: layer && (layer._id || layer.id), left, top, right, bottom, tx, ty, dx, dy });
					errors.push({layer: layer.name || layer.id, error: 'invalid dx/dy', left, top, tx, ty, dx, dy});
					continue;
				}

				console.log('calculated move', { left, top, right, bottom, lw, lh, tx, ty, dx, dy });

				// ensure selected (select is allowed inside modal)
				try{
					await photoshop.action.batchPlay([{ _obj: 'select', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }], {synchronousExecution: true});
				}catch(selErr){ console.warn('select layer failed', String(selErr)); }

				// primary: DOM translate if available
				let moved = false;
				try{
					if(typeof layer.translate === 'function'){
						await layer.translate(dx, dy);
						moved = true;
						console.log('layer.translate succeeded', { name: layer.name });
					}
				}catch(domErr){ console.warn('layer.translate failed', String(domErr)); }

				// fallback: batchPlay translate (still inside modal)
				if(!moved){
					try{
						const resp = await photoshop.action.batchPlay([
							{ _obj: 'translate', _target: [{ _ref: 'layer', _id: layer._id || layer.id }], horizontal: { _unit: 'pixelsUnit', _value: dx }, vertical: { _unit: 'pixelsUnit', _value: dy } }
						], {synchronousExecution: true});
						console.log('batchPlay translate response', resp);
					}catch(bpErr){ console.warn('batchPlay translate failed', String(bpErr)); }
				}

				// verify move by reading bounds again
				try{
					const afterResp = await photoshop.action.batchPlay([{ _obj: 'get', _target: [{ _ref: 'layer', _id: layer._id || layer.id }] }], {synchronousExecution: true});
					const ab = afterResp && afterResp[0] && afterResp[0].bounds;
					const pick = v => (v && (v._value !== undefined ? v._value : v.value) !== undefined) ? Number(v._value !== undefined ? v._value : v.value) : undefined;
					const left2 = pick(ab && ab.left);
					const top2 = pick(ab && ab.top);
					console.log('post-move bounds', { left: left2, top: top2 });
					if(left2 === left && top2 === top){
						console.log('bounds unchanged after translate; attempting DOM duplicate fallback', { id: layer._id || layer.id });
						try{
							if(typeof layer.duplicate === 'function'){
								const newLayer = layer.duplicate();
								if(newLayer && typeof newLayer.translate === 'function'){
									await newLayer.translate(dx, dy);
									console.log('moved duplicated layer via DOM translate', { name: newLayer.name });
								}else{
									console.log('duplicated layer has no translate method');
								}
							}else{
								console.log('layer.duplicate() not available');
							}
						}catch(domDupErr){ console.error('DOM duplicate fallback failed', domDupErr); }
					}
				}catch(e){ console.error('post-move bounds check failed', e); }

			}catch(err){
				console.error('move layer failed', err);
				errors.push({layer: layer.name || layer.id, error: String(err)});
			}
		}

		if(errors.length>0){
			await showAlert('部分图层移动失败，查看控制台获取详情。');
			console.log('randomize errors:', errors);
		}

	}, {commandName: 'PixBox: Randomize Layers'});

	console.log('moveSelectedLayersRandom end');
}

module.exports = { moveSelectedLayersRandom };
