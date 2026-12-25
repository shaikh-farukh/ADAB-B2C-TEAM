import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, Layers, RefreshCw } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { CatalogAPI } from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

function buildCategoryTreeFromFlat(flatList) {
  const map = new Map();
  const roots = [];
  flatList.forEach((c) =>
    map.set(c.id, {
      ...c,
      children: Array.isArray(c.children) ? [...c.children] : [],
    })
  );
  flatList.forEach((c) => {
    if (c.parent_id && map.has(c.parent_id)) {
      const parentNode = map.get(c.parent_id);
      if (!parentNode.children.some((child) => child.id === c.id)) {
        parentNode.children.push(map.get(c.id));
      }
    } else if (!c.parent_id) {
      roots.push(map.get(c.id));
    }
  });
  return roots;
}

function CategoryThumb({ cat, size = 40 }) {
  const [failed, setFailed] = useState(false);
  const url = cat?.image_url || cat?.image || '';
  const showImage = Boolean(url) && !failed;
  const initial = String(cat?.name || 'C').trim().charAt(0).toUpperCase();

  return (
    <View
      style={[
        styles.thumbBox,
        { width: size, height: size, borderRadius: Math.round(size * 0.28) },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: url }}
          style={styles.thumbImg}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.thumbInitial}>{initial}</Text>
      )}
    </View>
  );
}

export default function CategoriesScreen({ navigation, route }) {
  const { totalItemCount } = useApp();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const requestedSlug = route?.params?.category || route?.params?.slug || '';

  const fetchTree = useCallback(async () => {
    setError('');
    try {
      let roots = [];
      try {
        const res = await CatalogAPI.getCategoryTree();
        const raw = res?.data ?? res;
        const list = Array.isArray(raw) ? raw : [];
        roots = list.filter(
          (c) => c && (c.parent_id === null || c.parent_id === undefined)
        );
        if (roots.length === 0 && list.length > 0) {
          roots = buildCategoryTreeFromFlat(list);
        }
      } catch {
        const flatRes = await CatalogAPI.getCategories();
        const flatRaw = flatRes?.data ?? flatRes;
        const flatList = Array.isArray(flatRaw) ? flatRaw : [];
        roots = buildCategoryTreeFromFlat(flatList);
      }

      setCategories(roots);
      if (roots.length > 0) {
        const matched = requestedSlug
          ? roots.find(
              (c) =>
                c.slug === requestedSlug || String(c.id) === String(requestedSlug)
            )
          : null;
        setSelectedCategory((prev) => {
          if (matched) return matched;
          if (prev) {
            return roots.find((c) => c.id === prev.id) || roots[0];
          }
          return roots[0];
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load departments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [requestedSlug]);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  const openCategoryBrowse = (cat) => {
    if (!cat) return;
    navigation.navigate('Browse', {
      category: cat.slug || cat.name || String(cat.id),
      categoryName: cat.name,
    });
  };

  const level2 = Array.isArray(selectedCategory?.children)
    ? selectedCategory.children
    : [];

  return (
    <View style={styles.root}>
      {/* Compact Hero Intro Strip */}
      <LinearGradient
        colors={GRADIENTS.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroBanner}
      >
        <Text style={styles.heroEyebrow}>ALL DEPARTMENTS</Text>
        <Text style={styles.heroTitle}>Browse by Category</Text>
        <Text style={styles.heroSub}>
          {categories.length > 0
            ? `${categories.length} departments from verified neighbourhood stores`
            : 'Loading departments across local stores...'}
        </Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brand[700]} />
          <Text style={styles.loadingText}>Loading departments...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={fetchTree} style={styles.retryBtn}>
            <RefreshCw size={14} color={COLORS.text.inverse} />
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.splitContainer}>
          {/* Left 88px Parent Category Rail */}
          <ScrollView
            style={styles.leftRail}
            contentContainerStyle={{
              paddingBottom: totalItemCount > 0 ? 110 : 24,
            }}
            showsVerticalScrollIndicator={false}
          >
            {categories.map((cat) => {
              const isSelected = selectedCategory?.id === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategory(cat)}
                  style={[
                    styles.railItem,
                    isSelected && styles.railItemActive,
                  ]}
                >
                  <CategoryThumb cat={cat} size={38} />
                  <Text
                    style={[
                      styles.railLabel,
                      isSelected && styles.railLabelActive,
                    ]}
                    numberOfLines={2}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Right Level-2 & Level-3 Subcategories Pane */}
          <ScrollView
            style={styles.rightPane}
            contentContainerStyle={[
              styles.rightPaneContent,
              { paddingBottom: totalItemCount > 0 ? 110 : 24 },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  fetchTree();
                }}
                colors={[COLORS.brand[700]]}
              />
            }
          >
            {selectedCategory ? (
              <>
                <View style={styles.parentHeaderCard}>
                  <CategoryThumb cat={selectedCategory} size={46} />
                  <View style={styles.parentHeaderInfo}>
                    <Text style={styles.parentTitle} numberOfLines={2}>
                      {selectedCategory.name}
                    </Text>
                    <Text style={styles.parentSub}>
                      {level2.length > 0
                        ? `${level2.length} subcategories available`
                        : 'Browse all products in this category'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => openCategoryBrowse(selectedCategory)}
                    style={styles.viewAllBtn}
                  >
                    <Text style={styles.viewAllText}>View all</Text>
                    <ArrowUpRight size={13} color={COLORS.text.inverse} />
                  </Pressable>
                </View>

                {level2.length === 0 ? (
                  <View style={styles.emptySubCard}>
                    <Layers size={28} color={COLORS.brand[600]} />
                    <Text style={styles.emptySubTitle}>
                      Explore {selectedCategory.name}
                    </Text>
                    <Pressable
                      onPress={() => openCategoryBrowse(selectedCategory)}
                      style={styles.browseBtn}
                    >
                      <Text style={styles.browseBtnText}>
                        Browse Products
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  level2.map((l2) => {
                    const level3 = Array.isArray(l2.children) ? l2.children : [];
                    return (
                      <View key={l2.id} style={styles.l2Card}>
                        <Pressable
                          onPress={() => openCategoryBrowse(l2)}
                          style={styles.l2Header}
                        >
                          <View style={styles.l2TitleRow}>
                            <CategoryThumb cat={l2} size={32} />
                            <Text style={styles.l2Title} numberOfLines={1}>
                              {l2.name}
                            </Text>
                          </View>
                          <Text style={styles.l2Link}>Explore →</Text>
                        </Pressable>

                        {level3.length > 0 ? (
                          <View style={styles.l3Grid}>
                            {level3.map((l3) => (
                              <Pressable
                                key={l3.id}
                                onPress={() => openCategoryBrowse(l3)}
                                style={styles.l3Tile}
                              >
                                <CategoryThumb cat={l3} size={44} />
                                <Text style={styles.l3Name} numberOfLines={2}>
                                  {l3.name}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </>
            ) : null}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  heroBanner: {
    marginHorizontal: LAYOUT.pagePaddingX,
    marginTop: 12,
    borderRadius: RADII.card,
    padding: 14,
    gap: 2,
  },
  heroEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[300],
    letterSpacing: 0.7,
  },
  heroTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.inverse,
  },
  heroSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.brand[100],
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  errorCard: {
    margin: 16,
    padding: 18,
    borderRadius: RADII.card,
    backgroundColor: COLORS.surface.card,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.semantic.danger,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.control,
  },
  retryText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.inverse,
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingTop: 12,
    gap: 10,
  },
  leftRail: {
    width: 88,
    maxWidth: 88,
    flexGrow: 0,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 4,
  },
  railItem: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    gap: 5,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  railItemActive: {
    backgroundColor: COLORS.brand[50],
    borderLeftColor: COLORS.brand[700],
  },
  railLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    color: COLORS.text.muted,
    textAlign: 'center',
    lineHeight: 13,
  },
  railLabelActive: {
    fontFamily: FONTS.bold,
    color: COLORS.brand[900],
  },
  thumbBox: {
    backgroundColor: COLORS.brand[50],
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbInitial: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.brand[700],
  },
  rightPane: {
    flex: 1,
  },
  rightPaneContent: {
    gap: 12,
  },
  parentHeaderCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.card,
  },
  parentHeaderInfo: {
    flex: 1,
    minWidth: 0,
  },
  parentTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  parentSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    marginTop: 2,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.control,
  },
  viewAllText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.inverse,
  },
  emptySubCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptySubTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  browseBtn: {
    backgroundColor: COLORS.brand[700],
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.control,
  },
  browseBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.inverse,
  },
  l2Card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    gap: 12,
    ...SHADOWS.card,
  },
  l2Header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  l2TitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  l2Title: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  l2Link: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  l3Grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  l3Tile: {
    width: '30%',
    minWidth: 74,
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
  },
  l3Name: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.muted,
    textAlign: 'center',
    lineHeight: 14,
  },
});
