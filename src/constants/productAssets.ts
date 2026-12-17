/**
 * Unbranded, copyright-free 4:3 product studio photos bundled locally for offline
 * POS billing & catalog rendering across Sale Screen, Products Screen, QuickBillPad,
 * Items Sidebar, and Product Details Drawer.
 */

const biryaniMasalaImg = require('../../assets/images/products/biryani_masala.jpg');
const freshMilkImg = require('../../assets/images/products/fresh_milk.jpg');
const blackTeaImg = require('../../assets/images/products/black_tea.jpg');
const cookingOilImg = require('../../assets/images/products/cooking_oil.jpg');
const colaDrinkImg = require('../../assets/images/products/cola_drink.jpg');
const potatoChipsImg = require('../../assets/images/products/potato_chips.jpg');
const roseSyrupImg = require('../../assets/images/products/rose_syrup.jpg');
const tomatoKetchupImg = require('../../assets/images/products/tomato_ketchup.jpg');
const bakeryBreadImg = require('../../assets/images/products/bakery_bread.jpg');
const bathSoapImg = require('../../assets/images/products/bath_soap.jpg');
const washingPowderImg = require('../../assets/images/products/washing_powder.jpg');
const cookingGheeImg = require('../../assets/images/products/cooking_ghee.jpg');
const teaWhitenerImg = require('../../assets/images/products/tea_whitener.jpg');
const pastaMacaroniImg = require('../../assets/images/products/pasta_macaroni.jpg');
const antisepticLiquidImg = require('../../assets/images/products/antiseptic_liquid.jpg');
const basmatiRiceImg = require('../../assets/images/products/basmati_rice.jpg');

export const PRODUCT_ASSET_REGISTRY: Record<string, any> = {
  // Generic unbranded product IDs
  prod_biryani_masala: biryaniMasalaImg,
  prod_fresh_milk: freshMilkImg,
  prod_black_tea: blackTeaImg,
  prod_cooking_oil: cookingOilImg,
  prod_cola_drink: colaDrinkImg,
  prod_potato_chips: potatoChipsImg,
  prod_rose_syrup: roseSyrupImg,
  prod_tomato_ketchup: tomatoKetchupImg,
  prod_bakery_bread: bakeryBreadImg,
  prod_bath_soap: bathSoapImg,
  prod_washing_powder: washingPowderImg,
  prod_cooking_ghee: cookingGheeImg,
  prod_tea_whitener: teaWhitenerImg,
  prod_pasta_macaroni: pastaMacaroniImg,
  prod_antiseptic_liquid: antisepticLiquidImg,
  prod_basmati_rice: basmatiRiceImg,

  // Short asset / basename keys
  biryani_masala: biryaniMasalaImg,
  fresh_milk: freshMilkImg,
  black_tea: blackTeaImg,
  cooking_oil: cookingOilImg,
  cola_drink: colaDrinkImg,
  potato_chips: potatoChipsImg,
  rose_syrup: roseSyrupImg,
  tomato_ketchup: tomatoKetchupImg,
  bakery_bread: bakeryBreadImg,
  bath_soap: bathSoapImg,
  washing_powder: washingPowderImg,
  cooking_ghee: cookingGheeImg,
  tea_whitener: teaWhitenerImg,
  pasta_macaroni: pastaMacaroniImg,
  antiseptic_liquid: antisepticLiquidImg,
  basmati_rice: basmatiRiceImg,

  // Backward-compatible ID aliases for previously seeded local databases
  prod_shan_masala: biryaniMasalaImg,
  prod_olpers_milk: freshMilkImg,
  prod_tapal_tea: blackTeaImg,
  prod_habib_oil: cookingOilImg,
  prod_pepsi_15l: colaDrinkImg,
  prod_lays_masala: potatoChipsImg,
  prod_rooh_afza: roseSyrupImg,
  prod_national_ketchup: tomatoKetchupImg,
  prod_dawn_bread: bakeryBreadImg,
  prod_lux_soap: bathSoapImg,
  prod_surf_excel: washingPowderImg,
  prod_dalda_ghee: cookingGheeImg,
  prod_everyday_milk: teaWhitenerImg,
  prod_kolson_macaroni: pastaMacaroniImg,
  prod_dettol_liquid: antisepticLiquidImg,
  prod_super_basmati: basmatiRiceImg,
  shan_masala: biryaniMasalaImg,
  olpers_milk: freshMilkImg,
  tapal_tea: blackTeaImg,
  habib_oil: cookingOilImg,
  pepsi_15l: colaDrinkImg,
  lays_masala: potatoChipsImg,
  rooh_afza: roseSyrupImg,
  national_ketchup: tomatoKetchupImg,
  dawn_bread: bakeryBreadImg,
  lux_soap: bathSoapImg,
  surf_excel: washingPowderImg,
  dalda_ghee: cookingGheeImg,
  everyday_milk: teaWhitenerImg,
  kolson_macaroni: pastaMacaroniImg,
  dettol_liquid: antisepticLiquidImg,
  super_basmati: basmatiRiceImg,
};

/**
 * Resolves a product identifier, URI, or asset tag to a bundled local image asset.
 * Returns null if no local asset is registered (falls back to remote URI or icon).
 */
export function getProductLocalAsset(keyOrUri?: string | null): any | null {
  if (!keyOrUri) return null;

  const cleanKey = keyOrUri.replace(/^(asset:|local:)/, '').trim();

  if (PRODUCT_ASSET_REGISTRY[cleanKey]) {
    return PRODUCT_ASSET_REGISTRY[cleanKey];
  }

  const filename = cleanKey.split('/').pop()?.split('?')[0]?.replace(/\.[^/.]+$/, '');
  if (filename && PRODUCT_ASSET_REGISTRY[filename]) {
    return PRODUCT_ASSET_REGISTRY[filename];
  }

  return null;
}
