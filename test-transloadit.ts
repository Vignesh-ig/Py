import crypto from 'crypto';

async function run() {
  const authKey = process.env.TRANSLOADIT_AUTH_KEY;
  const templateId = process.env.TRANSLOADIT_TEMPLATE_ID;
  
  const params = {
    auth: { key: authKey },
    template_id: templateId,
    steps: {
      import: {
        robot: '/http/import',
        url: 'https://picsum.photos/400/400'
      },
      cropped: {
        use: 'import',
        robot: '/image/resize',
        resize_strategy: 'crop',
        crop: {
          x1: '20%',
          y1: '20%',
          x2: '80%',
          y2: '80%'
        }
      }
    }
  };

  const formData = new FormData();
  formData.append('params', JSON.stringify(params));

  const res = await fetch('https://api2.transloadit.com/assemblies', { method: 'POST', body: formData });
  const data = await res.json();
  
  let result;
  for(let i=0; i<30; i++) {
    const check = await fetch(data.assembly_ssl_url);
    const checkData = await check.json();
    if(checkData.ok === 'ASSEMBLY_COMPLETED') {
      result = checkData;
      break;
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  
  console.log('Original dimensions:', result?.results?.import?.[0]?.meta?.width, result?.results?.import?.[0]?.meta?.height);
  console.log('Cropped dimensions:', result?.results?.cropped?.[0]?.meta?.width, result?.results?.cropped?.[0]?.meta?.height);
  console.log('Original URL:', result?.results?.import?.[0]?.ssl_url);
  console.log('Cropped URL:', result?.results?.cropped?.[0]?.ssl_url);
}

run().catch(console.error);
