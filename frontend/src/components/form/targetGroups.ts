import { TARGET_GROUP_LABELS } from '../../types';

/**
 * The target groups with an own entry added: a known group's key or label picks the group,
 * anything else is stored as typed; nothing changes if it's there already (any case).
 */
export const withTargetGroup = (groups: string[], text: string): string[] => {
  const needle = text.toLowerCase();
  const knownKey = Object.entries(TARGET_GROUP_LABELS).find(
    ([key, label]) => key === needle || label.toLowerCase() === needle,
  )?.[0];
  const entry = knownKey ?? text;
  return groups.some((group) => group.toLowerCase() === entry.toLowerCase()) ? groups : [...groups, entry];
};
