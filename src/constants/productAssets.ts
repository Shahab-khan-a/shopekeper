/**
 * Photorealistic local product packshots registry for offline POS billing & catalog screenshots.
 * Enables instant, zero-latency, 100% offline image rendering across Sale Screen, Products Screen,
 * QuickBillPad, Items Sidebar, and Product Details Drawer.
 */

export const PRODUCT_ASSET_REGISTRY: Record<string, any> = {
  // Keyed by Product ID
  prod_shan_masala: require('../../assets/images/products/shan_masala.jpg'),
  prod_olpers_milk: require('../../assets/images/products/olpers_milk.jpg'),
  prod_tapal_tea: require('../../assets/images/products/tapal_tea.jpg'),
  prod_habib_oil: require('../../assets/images/products/habib_oil.jpg'),
  prod_pepsi_15l: require('../../assets/images/products/pepsi_15l.jpg'),
  prod_lays_masala: require('../../assets/images/products/lays_masala.jpg'),
  prod_rooh_afza: require('../../assets/images/products/rooh_afza.jpg'),
  prod_national_ketchup: require('../../assets/images/products/national_ketchup.jpg'),
  prod_dawn_bread: require('../../assets/images/products/dawn_bread.jpg'),
  prod_lux_soap: require('../../assets/images/products/lux_soap.jpg'),
  prod_surf_excel: require('../../assets/images/products/surf_excel.jpg'),
  prod_dalda_ghee: require('../../assets/images/products/dalda_ghee.jpg'),
  prod_everyday_milk: require('../../assets/images/products/everyday_milk.jpg'),
  prod_kolson_macaroni: require('../../assets/images/products/kolson_macaroni.jpg'),
  prod_dettol_liquid: require('../../assets/images/products/dettol_liquid.jpg'),
  prod_super_basmati: require('../../assets/images/products/super_basmati.jpg'),

  // Keyed by short name / file basename
  shan_masala: require('../../assets/images/products/shan_masala.jpg'),
  olpers_milk: require('../../assets/images/products/olpers_milk.jpg'),
  tapal_tea: require('../../assets/images/products/tapal_tea.jpg'),
  habib_oil: require('../../assets/images/products/habib_oil.jpg'),
  pepsi_15l: require('../../assets/images/products/pepsi_15l.jpg'),
  lays_masala: require('../../assets/images/products/lays_masala.jpg'),
  rooh_afza: require('../../assets/images/products/rooh_afza.jpg'),
  national_ketchup: require('../../assets/images/products/national_ketchup.jpg'),
  dawn_bread: require('../../assets/images/products/dawn_bread.jpg'),
  lux_soap: require('../../assets/images/products/lux_soap.jpg'),
  surf_excel: require('../../assets/images/products/surf_excel.jpg'),
  dalda_ghee: require('../../assets/images/products/dalda_ghee.jpg'),
  everyday_milk: require('../../assets/images/products/everyday_milk.jpg'),
  kolson_macaroni: require('../../assets/images/products/kolson_macaroni.jpg'),
  dettol_liquid: require('../../assets/images/products/dettol_liquid.jpg'),
  super_basmati: require('../../assets/images/products/super_basmati.jpg'),
};

/**
 * Resolves a product identifier, URI, or asset tag to a bundled local image asset.
 * Returns null if no local asset is registered (falls back to remote URI or icon).
 */
export function getProductLocalAsset(keyOrUri?: string | null): any | null {
  if (!keyOrUri) return null;

  // Clean tag prefixes if any: 'asset:prod_shan_masala' or 'local:prod_shan_masala'
  const cleanKey = keyOrUri.replace(/^(asset:|local:)/, '').trim();

  if (PRODUCT_ASSET_REGISTRY[cleanKey]) {
    return PRODUCT_ASSET_REGISTRY[cleanKey];
  }

  // Also check if URI ends with filename e.g. "shan_masala.jpg"
  const filename = cleanKey.split('/').pop()?.split('?')[0]?.replace(/\.[^/.]+$/, '');
  if (filename && PRODUCT_ASSET_REGISTRY[filename]) {
    return PRODUCT_ASSET_REGISTRY[filename];
  }

  return null;
}
