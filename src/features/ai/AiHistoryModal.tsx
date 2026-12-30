import { Check, MoreHorizontal, Pencil, Search, SquarePen, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScalePressable } from '@/components/ScalePressable';
import { fonts as tf } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import {
  type AiConversation,
  deleteAiConversation,
  fetchAiConversations,
  renameAiConversation,
} from './texaloAiService';

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const days = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
      86_400_000
  );
  if (days <= 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString([], { weekday: 'long' });
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

function AiHistory({
  activeId,
  onOpen,
  onNew,
  onDeleted,
  onClose,
}: {
  activeId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const { colors, glass, isGlassTheme } = useTheme();
  const card = isGlassTheme ? glass.cardBg : colors.surface;

  const [query, setQuery] = useState('');
  const [chats, setChats] = useState<AiConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const requestId = useRef(0);
  useEffect(() => {
    const id = ++requestId.current;
    const timer = setTimeout(
      () => {
        setLoading(true);
        fetchAiConversations(query)
          .then((list) => {
            if (id !== requestId.current) return;
            setChats(list);
            setError(null);
          })
          .catch((err) => {
            if (id !== requestId.current) return;
            setError(err instanceof Error ? err.message : 'Could not load your chats.');
          })
          .finally(() => {
            if (id === requestId.current) setLoading(false);
          });
      },
      query.trim() ? 450 : 0
    );
    return () => clearTimeout(timer);
  }, [query, reloadKey]);

  const saveTitle = async () => {
    if (!editing) return;
    const { id, title } = editing;
    if (!title.trim()) return;
    setEditing(null);
    try {
      const updated = await renameAiConversation(id, title.trim());
      setChats((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename this chat.');
    }
  };

  const confirmDelete = (chat: AiConversation) => {
    setMenuId(null);
    Alert.alert('Delete this chat?', `"${chat.title}" will be removed for good.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteAiConversation(chat.id)
            .then(() => {
              setChats((prev) => prev.filter((c) => c.id !== chat.id));
              onDeleted(chat.id);
            })
            .catch((err) =>
              setError(err instanceof Error ? err.message : 'Could not delete this chat.')
            );
        },
      },
    ]);
  };

  const renderChat = ({ item, index }: { item: AiConversation; index: number }) => {
    const isEditing = editing?.id === item.id;
    const active = item.id === activeId;
    return (
      <View
        style={[
          { backgroundColor: card },
          index === 0 && styles.first,
          index === chats.length - 1 && styles.last,
        ]}
      >
        <View style={styles.row}>
          {isEditing ? (
            <TextInput
              value={editing.title}
              onChangeText={(title) => setEditing({ id: item.id, title })}
              onSubmitEditing={() => {
                void saveTitle();
              }}
              autoFocus
              selectTextOnFocus
              maxLength={60}
              returnKeyType="done"
              accessibilityLabel="Chat name"
              style={[
                styles.editInput,
                { color: colors.text, backgroundColor: colors.background },
              ]}
            />
          ) : (
            <ScalePressable
              onPress={() => onOpen(item.id)}
              onLongPress={() => setMenuId(item.id)}
              scaleTo={0.985}
              hitSlop={0}
              style={styles.rowMain}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                numberOfLines={1}
                style={[styles.rowTitle, { color: active ? colors.accentText : colors.text }]}
              >
                {item.title}
              </Text>
              <Text style={[styles.rowWhen, { color: colors.muted }]}>
                {active ? 'Open now' : formatWhen(item.updatedAt)}
              </Text>
            </ScalePressable>
          )}
          <ScalePressable
            onPress={() => {
              if (isEditing) void saveTitle();
              else setMenuId(menuId === item.id ? null : item.id);
            }}
            style={styles.iconBtn}
            hitSlop={0}
            accessibilityRole="button"
            accessibilityLabel={isEditing ? 'Save name' : `Options for ${item.title}`}
          >
            {isEditing ? (
              <Check size={20} color={colors.accentText} strokeWidth={2.2} />
            ) : (
              <MoreHorizontal size={20} color={colors.muted} strokeWidth={2} />
            )}
          </ScalePressable>
        </View>
        {menuId === item.id && !isEditing ? (
          <View style={styles.menu}>
            <ScalePressable
              onPress={() => {
                setMenuId(null);
                setEditing({ id: item.id, title: item.title });
              }}
              style={[styles.menuBtn, { backgroundColor: colors.background }]}
              accessibilityRole="button"
            >
              <Pencil size={16} color={colors.text} strokeWidth={2} />
              <Text style={[styles.menuText, { color: colors.text }]}>Rename</Text>
            </ScalePressable>
            <ScalePressable
              onPress={() => confirmDelete(item)}
              style={[styles.menuBtn, { backgroundColor: colors.background }]}
              accessibilityRole="button"
            >
              <Trash2 size={16} color={colors.danger} strokeWidth={2} />
              <Text style={[styles.menuText, { color: colors.danger }]}>Delete</Text>
            </ScalePressable>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            AI chats
          </Text>
          <ScalePressable
            onPress={onClose}
            style={[styles.close, { backgroundColor: card }]}
            accessibilityRole="button"
            accessibilityLabel="Close chat list"
          >
            <X size={20} color={colors.text} strokeWidth={2} />
          </ScalePressable>
        </View>

        <View style={[styles.search, { backgroundColor: card }]}>
          <Search size={20} color={colors.muted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by word or topic"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            accessibilityLabel="Search AI chats"
            style={[styles.searchInput, { color: colors.text }]}
          />
          {query ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={18} color={colors.muted} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        {error ? (
          <Pressable
            onPress={() => setReloadKey((key) => key + 1)}
            style={styles.errorRow}
            accessibilityRole="button"
          >
            <Text style={[styles.error, { color: colors.danger }]}>{error} Tap to try again.</Text>
          </Pressable>
        ) : null}

        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          renderItem={renderChat}
          style={styles.screen}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator size="small" color={colors.accentText} style={styles.loader} />
            ) : error ? undefined : (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {query.trim() ? 'No matching chats' : 'No saved chats yet'}
                </Text>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  {query.trim()
                    ? 'Try describing the topic another way.'
                    : 'Everything you ask Texalo is saved here.'}
                </Text>
              </View>
            )
          }
        />

        <ScalePressable
          onPress={onNew}
          style={[styles.newBtn, { backgroundColor: colors.ink }]}
          accessibilityRole="button"
        >
          <SquarePen size={18} color={colors.onInk} strokeWidth={2} />
          <Text style={[styles.newText, { color: colors.onInk }]}>New chat</Text>
        </ScalePressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function AiHistoryModal({
  visible,
  ...props
}: { visible: boolean } & Parameters<typeof AiHistory>[0]) {
  if (!visible) return null;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <AiHistory {...props} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  title: { fontSize: 34, lineHeight: 40, letterSpacing: -0.7, fontFamily: tf.display },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  search: {
    height: 50,
    borderRadius: 25,
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, minWidth: 0, height: 50, padding: 0, fontSize: 15, fontFamily: tf.regular },
  errorRow: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  error: { fontSize: 13, lineHeight: 18, fontFamily: tf.medium },
  list: { paddingHorizontal: 12, paddingBottom: 16 },
  first: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 6 },
  last: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 62, paddingRight: 8 },
  rowMain: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 11, paddingLeft: 18 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontFamily: tf.semibold },
  rowWhen: { fontSize: 12, lineHeight: 16, fontFamily: tf.regular },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  editInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    marginLeft: 12,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 15,
    fontFamily: tf.regular,
  },
  menu: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  menuBtn: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuText: { fontSize: 14, fontFamily: tf.semibold },
  loader: { marginTop: 40 },
  empty: { alignItems: 'center', paddingTop: 44, paddingHorizontal: 32, gap: 6 },
  emptyTitle: { fontSize: 20, lineHeight: 26, fontFamily: tf.displaySemibold },
  emptyText: { fontSize: 14, lineHeight: 20, textAlign: 'center', fontFamily: tf.regular },
  newBtn: {
    height: 54,
    borderRadius: 27,
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  newText: { fontSize: 16, fontFamily: tf.semibold },
});
