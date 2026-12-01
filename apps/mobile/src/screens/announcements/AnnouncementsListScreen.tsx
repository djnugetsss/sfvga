import React from 'react';
import { useRoute, useNavigation, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/RootNavigator';
import Button from '@/components/ui/Button';
import { ScrollView, StyleSheet, SafeAreaView, RefreshControl, View } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { useAnnouncements } from '@/hooks/useAnnouncements';
import { AnnouncementListItem } from '@/components/announcements/AnnouncementListItem';
import { EmptyState } from '@/components/ui/EmptyState';
import { InlineRetryBanner } from '@/components/ui/InlineRetryBanner';
import { AnnouncementRowSkeleton } from '@/components/ui/ContentSkeletons';
import { toDate, formatRelative } from '@/utils/dateFormat';
import { AnimatedScreen } from '@/components/ui/AnimatedScreen';

/**
 * The Home "See all" destination (UI/UX spec §3): the same announcements feed, un-truncated.
 * Reuses the useAnnouncements hook and AnnouncementListItem component.
 */
export default function AnnouncementsListScreen() {
  const { colors, spacing } = useTheme();
  const { data: announcements, isLoading, isRefetching, isError, refetch } = useAnnouncements();

  const route = useRoute<RouteProp<RootStackParamList, 'AnnouncementsList'>>();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList, 'AnnouncementsList'>>();
  const announcementId = route.params?.announcementId,
    eventId = route.params?.eventId;
  const visible = announcements?.filter((item) =>
    announcementId ? item.id === announcementId : eventId ? item.eventId === eventId : true,
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { padding: spacing.md, paddingBottom: spacing.xxl },
        ]}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.brand} />
        }
      >
        <View>
          {announcementId || eventId ? (
            <View style={{ marginBottom: spacing.md }}>
              <Button
                title="All announcements"
                variant="secondary"
                onPress={() =>
                  navigation.setParams({ announcementId: undefined, eventId: undefined })
                }
              />
            </View>
          ) : null}
          {isError && announcements?.length ? <InlineRetryBanner onRetry={refetch} /> : null}
          {isLoading ? (
            <>
              <AnnouncementRowSkeleton />
              <AnnouncementRowSkeleton />
              <AnnouncementRowSkeleton />
            </>
          ) : !visible?.length ? (
            isError ? (
              <EmptyState
                message="We couldn't load announcements. Check your connection and try again."
                actionLabel="Retry"
                onAction={refetch}
              />
            ) : (
              <EmptyState message="No announcements yet." />
            )
          ) : (
            visible.map((a, index) => {
              const created = toDate(a.createdAt);
              return (
                <AnimatedScreen key={a.id} delay={Math.min(index * 35, 200)}>
                  <AnnouncementListItem
                    key={a.id}
                    title={a.title}
                    body={a.body}
                    timestampLabel={created ? formatRelative(created) : undefined}
                  />
                </AnimatedScreen>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { width: '100%', maxWidth: 820, alignSelf: 'center' },
});
