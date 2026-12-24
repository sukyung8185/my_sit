// Vercel에 넣어 둔 주소와 키를 화면에 전달합니다. 이 파일에는 키를 적지 않습니다.
module.exports = (req, res) => {
  const url = (process.env.SUPABASE_URL || '여기에_주소').trim();
  let key = (process.env.SUPABASE_KEY || '여기에_키').trim();
  // 공개용(Publishable) 키가 아니면 내보내지 않습니다.
  if (!key.startsWith('sb_publishable_')) key = '여기에_키';
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end('const SUPABASE_URL = ' + JSON.stringify(url) + ';\nconst SUPABASE_KEY = ' + JSON.stringify(key) + ';\n');
};
