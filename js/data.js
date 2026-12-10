// 作物とフィールドの数値は data/*.json から読む（コードには書かない）。
// 作物を crops.json に1件足すだけで、畑・ショップ・図鑑のすべてに出てくる。
export async function loadData(base = '') {
  const get = async p => {
    const r = await fetch(base + p, { cache: 'no-cache' });
    if (!r.ok) throw new Error(p + ' を読めませんでした（' + r.status + '）');
    return r.json();
  };
  const [crops, fields] = await Promise.all([get('data/crops.json'), get('data/fields.json')]);
  return {
    crops: [...crops.crops].sort((a, b) => a.no - b.no),
    fields: fields.fields,
    fitMultiplier: fields.fitMultiplier,
    wetDarken: fields.wetDarken,
  };
}
