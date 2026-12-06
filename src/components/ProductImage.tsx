import React, { useState, useEffect } from 'react';
import {
  Image,
  View,
  StyleSheet,
  StyleProp,
  ImageStyle,
  ViewStyle,
  ImageResizeMode,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { resolveDriveImageUrl } from '@/services/googleDriveService';
import { catalogPalette } from '@/components/CatalogIcon';
import { getProductLocalAsset } from '@/constants/productAssets';

interface ProductImageProps {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  fallbackIcon?: React.ReactNode;
  fallbackSize?: number;
  fallbackColor?: string;
  /** MaterialCommunityIcons glyph shown (on a tinted tile) when there is no photo. */
  iconName?: string;
  /** Optional product ID to resolve local asset even if uri is blank. */
  productId?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  uri,
  style,
  containerStyle,
  resizeMode = 'cover',
  fallbackIcon,
  fallbackSize = 32,
  fallbackColor = '#94a3b8',
  iconName,
  productId,
}) => {
  // 1. Instant Synchronous Bundled Local Asset Check
  const localAsset = getProductLocalAsset(uri) || getProductLocalAsset(productId);

  // Hooks MUST run before any early return (rules-of-hooks): previously the
  // localAsset return above them meant switching a product between a bundled
  // image and a remote/empty one crashed with "Rendered more hooks".
  const [resolvedUri, setResolvedUri] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    if (localAsset) return;

    if (!uri) {
      setResolvedUri(null);
      setHasError(false);
      return;
    }

    setHasError(false);

    // If already local data/blob, use directly
    if (uri.startsWith('data:') || uri.startsWith('blob:') || uri.startsWith('file://')) {
      setResolvedUri(uri);
      return;
    }

    // Resolve Drive URL
    setIsLoading(true);
    resolveDriveImageUrl(uri)
      .then((resolved) => {
        if (!isCancelled) {
          setResolvedUri(resolved || null);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setHasError(true);
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [uri, localAsset]);

  if (localAsset) {
    return (
      <Image
        source={localAsset}
        style={style}
        resizeMode={resizeMode}
      />
    );
  }

  if (!resolvedUri || hasError) {
    if (!fallbackIcon && iconName) {
      const p = catalogPalette(iconName);
      return (
        <View style={[styles.fallbackContainer, { backgroundColor: p.bg }, containerStyle]}>
          <MaterialCommunityIcons
            name={iconName as React.ComponentProps<typeof MaterialCommunityIcons>['name']}
            size={fallbackSize + 10}
            color={p.fg}
          />
        </View>
      );
    }
    return (
      <View style={[styles.fallbackContainer, containerStyle]}>
        {fallbackIcon || (
          <Ionicons name="cube-outline" size={fallbackSize} color={fallbackColor} />
        )}
      </View>
    );
  }

  return (
    <Image
      source={{ uri: resolvedUri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => {
        setHasError(true);
      }}
    />
  );
};

const styles = StyleSheet.create({
  fallbackContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
  },
});
