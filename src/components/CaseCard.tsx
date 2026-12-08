import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getStatusColors, THEME } from '../constants/theme';
import { LegalCase } from '../types/case';
import { formatBanglaDate, toBanglaDigits } from '../utils/bangla';

interface CaseCardProps {
  item: LegalCase;
  onPress: () => void;
  publicOwnerName?: string;
}

export function CaseCard({ item, onPress, publicOwnerName }: CaseCardProps) {
  const statusColors = getStatusColors(item.status);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{item.caseType}</Text>
          </View>
          <Text style={styles.caseNumber}>
            নং {toBanglaDigits(item.caseNumber)}
            {item.caseYear ? `/${toBanglaDigits(item.caseYear)}` : ''}
            {item.grNumber ? ` · জিআর ${toBanglaDigits(item.grNumber)}` : ''}
          </Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}>
          <Text style={[styles.statusText, { color: statusColors.fg }]}>
            {item.status}
          </Text>
        </View>
      </View>

      {!!publicOwnerName && (
        <View style={styles.publicRow}>
          <View style={styles.publicBadge}>
            <Text style={styles.publicBadgeText}>পাবলিক</Text>
          </View>
          <Text style={styles.publicOwner} numberOfLines={1}>
            {publicOwnerName}
          </Text>
        </View>
      )}

      <Text style={styles.partiesText} numberOfLines={1}>
        {item.partyName} বনাম {item.oppositePartyName || 'অজ্ঞাত বিপক্ষ'}
      </Text>

      <View style={styles.metaRow}>
        {!!item.representedSide && (
          <View style={styles.metaItem}>
            <Ionicons
              name="person-outline"
              size={14}
              color={THEME.primary}
            />
            <Text style={[styles.metaText, { color: THEME.primary, fontWeight: '600' }]}>
              {item.representedSide}
            </Text>
          </View>
        )}
        {!!item.policeStation && (
          <View style={styles.metaItem}>
            <Ionicons
              name="location-outline"
              size={14}
              color={THEME.textMuted}
            />
            <Text style={styles.metaText}>থানা: {item.policeStation}</Text>
          </View>
        )}
        {!!item.sectionsAndAct && (
          <View style={styles.metaItem}>
            <Ionicons
              name="document-text-outline"
              size={14}
              color={THEME.textMuted}
            />
            <Text style={styles.metaText} numberOfLines={1}>
              {item.sectionsAndAct}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.footerRow}>
        <View style={styles.dateBox}>
          <Ionicons name="calendar-outline" size={14} color={THEME.primary} />
          <Text style={styles.dateText}>
            পরবর্তী তারিখ:{' '}
            {item.nextHearingDate
              ? formatBanglaDate(item.nextHearingDate)
              : 'নির্ধারিত নয়'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  cardPressed: {
    opacity: 0.85,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeBadge: {
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  caseNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  publicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  publicBadge: {
    backgroundColor: THEME.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  publicBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  publicOwner: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  partiesText: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.text,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: THEME.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceAlt,
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.primary,
  },
});
