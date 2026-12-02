import { SAMPLE_PRODUCTS, SAMPLE_KHATA, generateDemoSalesInputs, SAMPLE_SHOP_SETTINGS } from '../src/services/demoDataService';
import { ProductRepository } from '../src/storage/repositories/ProductRepository';
import { CustomerRepository } from '../src/storage/repositories/CustomerRepository';
import { SaleRepository } from '../src/storage/repositories/SaleRepository';
import { SettingsRepository } from '../src/storage/repositories/SettingsRepository';
import { getDatabase } from '../src/storage/db';

async function runSeeder() {
  console.log('====================================================');
  console.log('🚀 SEEDING PLAY STORE SCREENSHOT DEMO DATA');
  console.log('====================================================');

  const db = getDatabase();

  // 1. Clean old data
  console.log('1. Clearing old test data...');
  await db.run('DELETE FROM sale_items');
  await db.run('DELETE FROM sales');
  await db.run('DELETE FROM khata_transactions');
  await db.run('DELETE FROM payments');
  await db.run('DELETE FROM customers');
  await db.run('DELETE FROM products');
  await db.run('DELETE FROM sync_queue');

  // 2. Set shop profile
  console.log('2. Configuring shop profile...');
  const currentSettings = await SettingsRepository.getSettings(db);
  const enhancedSettings = {
    ...currentSettings,
    ...SAMPLE_SHOP_SETTINGS,
  };
  await SettingsRepository.saveSettings(enhancedSettings, db);
  console.log(`   Shop: "${enhancedSettings.shopName}" | Owner: "${enhancedSettings.ownerName}"`);

  // 3. Seed Products
  console.log('3. Seeding 16 authentic retail products...');
  for (const p of SAMPLE_PRODUCTS) {
    await ProductRepository.insert(p, 'synced', db);
  }
  const allProds = await ProductRepository.getAll(db);
  console.log(`   ✅ Seeded ${allProds.length} products`);

  // 4. Seed Khata Customers
  console.log('4. Seeding 5 Khata customers with balances & transactions...');
  for (const c of SAMPLE_KHATA) {
    await CustomerRepository.insert(c, 'synced', db);
    if (c.transactions && c.transactions.length > 0) {
      for (const tx of c.transactions) {
        await CustomerRepository.addTransaction({ ...tx, customerId: c.id }, 'synced', db);
      }
    }
  }
  const allCusts = await CustomerRepository.getAll(db);
  const unsettledCusts = allCusts.filter((c) => (c.totalDebt || 0) > 0);
  const settledCusts = allCusts.filter((c) => (c.totalDebt || 0) <= 0);
  const totalKhata = allCusts.reduce((sum, c) => sum + (c.totalDebt || 0), 0);
  console.log(`   ✅ Seeded ${allCusts.length} customers (${unsettledCusts.length} Unsettled/Due, ${settledCusts.length} Settled/Clear) | Total Udhaar: Rs. ${totalKhata.toLocaleString()}`);

  // 5. Seed historical sales across previous 6 days (Today remains 0 sales)
  console.log('5. Completing 25 historical sales across the last 6 days (Today = 0)...');
  const demoSales = generateDemoSalesInputs(SAMPLE_PRODUCTS);
  for (const s of demoSales) {
    await SaleRepository.completeSaleTransaction(s, db);
  }

  const allSales = await SaleRepository.getAll(db);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const todaySales = allSales.filter((s) => new Date(s.date) >= startOfToday);
  const todayTotal = todaySales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
  const todayProfit = todaySales.reduce((sum, s) => sum + (s.totalProfit || 0), 0);

  const lifetimeTotal = allSales.reduce((sum, s) => sum + (s.grandTotal || 0), 0);
  const lifetimeProfit = allSales.reduce((sum, s) => sum + (s.totalProfit || 0), 0);

  console.log(`   ✅ Total Historical Sales: ${allSales.length} bills`);
  console.log(`   📅 Today's Sales Count: ${todaySales.length} orders (Top Card shows Rs. 0 / 0 bills)`);
  console.log(`   💰 Today's Revenue: Rs. ${todayTotal.toLocaleString()}`);
  console.log(`   📈 Today's Profit: Rs. ${todayProfit.toLocaleString()}`);
  console.log(`   📊 Report Total Store Revenue: Rs. ${lifetimeTotal.toLocaleString()}`);
  console.log(`   💎 Report Total Store Profit: Rs. ${lifetimeProfit.toLocaleString()}`);

  console.log('====================================================');
  console.log('🎉 SCREENSHOT DEMO DATA READY!');
  console.log('====================================================');
}

runSeeder()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seeding error:', err);
    process.exit(1);
  });
