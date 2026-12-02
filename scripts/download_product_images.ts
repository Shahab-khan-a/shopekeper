import fs from 'fs';
import path from 'path';
import https from 'https';

const PRODUCT_IMAGES: { filename: string; url: string }[] = [
  {
    filename: 'shan_masala.jpg',
    url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'olpers_milk.jpg',
    url: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'tapal_tea.jpg',
    url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'habib_oil.jpg',
    url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'pepsi_15l.jpg',
    url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'lays_masala.jpg',
    url: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'rooh_afza.jpg',
    url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'national_ketchup.jpg',
    url: 'https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'dawn_bread.jpg',
    url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'lux_soap.jpg',
    url: 'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'surf_excel.jpg',
    url: 'https://images.unsplash.com/photo-1585421514738-01798e348b17?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'dalda_ghee.jpg',
    url: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'everyday_milk.jpg',
    url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'kolson_macaroni.jpg',
    url: 'https://images.unsplash.com/photo-1608897013039-887f21d8c804?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'dettol_liquid.jpg',
    url: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=500&auto=format&fit=crop&q=80',
  },
  {
    filename: 'super_basmati.jpg',
    url: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=80',
  },
];

const targetDir = path.join(__dirname, '..', 'assets', 'images', 'products');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        return reject(new Error(`Failed with status: ${response.statusCode}`));
      }
      const fileStream = fs.createWriteStream(dest);
      response.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        resolve();
      });
      fileStream.on('error', (err) => {
        fs.unlink(dest, () => {});
        reject(err);
      });
    }).on('error', reject);
  });
}

async function run() {
  console.log('Downloading 16 photorealistic grocery product images to assets/images/products...');
  for (const item of PRODUCT_IMAGES) {
    const dest = path.join(targetDir, item.filename);
    try {
      await downloadFile(item.url, dest);
      const stat = fs.statSync(dest);
      console.log(`✅ Downloaded ${item.filename} (${Math.round(stat.size / 1024)} KB)`);
    } catch (err: any) {
      console.error(`❌ Error downloading ${item.filename}:`, err?.message || err);
    }
  }
  console.log('Done downloading all product packshots!');
}

run();
