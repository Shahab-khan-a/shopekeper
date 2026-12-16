/**
 * Regression proof for the New Bill barcode-scanner bug:
 * scan an unregistered code -> press the red "create" button -> fill the
 * form -> save -> scan the same code again -> still "unregistered".
 *
 * Root cause proven below against the real ProductRepository:
 * the scanner hands ProductModal a stub product (fresh id, empty name,
 * barcode set). The old save path treated any non-null edit target as an
 * UPDATE; ProductRepository.update() on a never-inserted id returns
 * silently (getById -> null), so the product and its barcode were never
 * saved. The fix routes scan stubs through insert (addProduct) instead.
 *
 * Run: npx tsx scripts/test_barcode_register.ts
 */
import { WebStorageAdapter } from '@/storage/db/WebStorageAdapter';
import { ProductRepository } from '@/storage/repositories/ProductRepository';
import { Product } from '@/types';

let passed = 0;
let failed = 0;
function check(label: string, cond: boolean) {
  if (cond) {
    passed++;
    console.log(`  PASS  ${label}`);
  } else {
    failed++;
    console.log(`  FAIL  ${label}`);
  }
}

// The exact comparison SaleBarcodeScannerSection.processBarcode performs.
function scannerLookup(products: Product[], rawCode: string): Product | undefined {
  const code = rawCode.trim();
  return products.find(
    (p) => p.barcode && p.barcode.trim().toLowerCase() === code.toLowerCase()
  );
}

async function main() {
  const db = new WebStorageAdapter();
  await db.init();

  const CODE = '8964001234567';

  // ── 1. The OLD (buggy) path: stub treated as an edit ──────────────────
  console.log('\n[1] Old save path — scanner stub sent to updateProduct');
  const stub: Product = {
    id: 'prod-' + Date.now(), // the id SaleScreen invents for the stub
    name: '',
    price: 0,
    stock: 0,
    category: 'Others',
    unit: 'piece',
    barcode: CODE,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const formPayload = {
    name: 'Test Biscuits',
    price: 120,
    stock: 50,
    category: 'Others' as const,
    unit: 'piece' as const,
    barcode: CODE,
  };
  await ProductRepository.update(stub.id, formPayload, 'pending', db as any);
  let products = await ProductRepository.getAll(db as any);
  check('update() on a never-inserted id saved nothing (bug reproduced)',
    products.length === 0);
  check('rescan after old-path registration still finds nothing',
    scannerLookup(products, CODE) === undefined);

  // ── 2. The FIXED path: stub routed to addProduct (insert) ────────────
  console.log('\n[2] Fixed save path — scanner stub sent to addProduct');
  const now = Date.now();
  const newProduct: Product = {
    ...formPayload,
    id: 'prod-' + now + '-' + Math.floor(Math.random() * 1000), // context-minted id
    sellingPrice: formPayload.price,
    createdAt: now,
    updatedAt: now,
  };
  await ProductRepository.insert(newProduct, 'pending', db as any);
  products = await ProductRepository.getAll(db as any);
  const byBarcode = await ProductRepository.getByBarcode(CODE, db as any);
  check('product now exists in the catalogue', products.length === 1);
  check('getByBarcode finds it', byBarcode?.name === 'Test Biscuits');
  const rescanned = scannerLookup(products, CODE);
  check('rescan of the same code now FINDS the product',
    rescanned?.name === 'Test Biscuits' && rescanned?.price === 120);

  // ── 3. No regression: editing a real product still updates ───────────
  console.log('\n[3] Normal edit path still works');
  const NEW_CODE = '1234567890128';
  await ProductRepository.update(
    newProduct.id,
    { barcode: NEW_CODE },
    'pending',
    db as any
  );
  products = await ProductRepository.getAll(db as any);
  check('edit moved the barcode to the new code',
    scannerLookup(products, NEW_CODE)?.id === newProduct.id &&
      scannerLookup(products, CODE) === undefined);

  console.log('\n====================================================');
  console.log(`📊 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
