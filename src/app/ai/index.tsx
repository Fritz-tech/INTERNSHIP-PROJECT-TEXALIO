import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  ArrowUp,
  ArrowUpRight,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clapperboard,
  Cpu,
  FileText,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Keyboard as KeyboardIcon,
  MessageCircle,
  PenLine,
  Search,
  Share2,
  Sigma,
  Sparkles,
  SquarePen,
  Video as VideoIcon,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import React, {
  type ComponentRef,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';

import { ElegantBackdrop, FilterChip } from '@/components/GlassUI';
import { AiMarkdown, MathSolutionView, parseMathSolution } from '@/features/ai/AiRichText';
import { MATH_ACTIONS, MathKeypad } from '@/features/ai/MathKeypad';
import {
  DEFAULT_TEXALO_IMAGE_MODELS,
  DEFAULT_TEXALO_VIDEO_MODELS,
  TEXALO_AI_MODES,
  type TexaloAiMode,
  type TexaloAiModelOption,
  type TexaloMessage,
  clearTexaloHistory,
  createTexaloMessage,
  fetchTexaloAiModels,
  loadTexaloHistory,
  saveTexaloHistory,
  sendTexaloAiMessage,
  uploadAiVideoAsset,
} from '@/features/ai/texaloAiService';
import { authClient } from '@/services/auth-client';
import { useTheme } from '@/theme/useTheme';
import { fonts as tf } from '@/theme/tokens';

interface StagedImageAttachment {
  uri: string;
  base64: string;
  mimeType: string;
}

interface StagedVideoAttachment {
  uri: string;
  fileName: string;
  mimeType: string;
}

const MODE_ICONS: Partial<Record<TexaloAiMode, LucideIcon>> = {
  talk: MessageCircle,
  study: Calculator,
  image_gen: ImagePlus,
  video_gen: Clapperboard,
  video_edit: Film,
  write_message: PenLine,
  notes: FileText,
};

const MATH_ACTION_PREFIX_RE = new RegExp(
  `^(${MATH_ACTIONS.map((a) => a.prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\function InlineBubbleVideo(')).join('|')})`
);

function ShimmerBar({ color, width, delay }: { color: string; width: `${number}%`; delay: number }) {
  const opacity = useSharedValue(0.25);
  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(0.7, { duration: 700 }), withTiming(0.25, { duration: 700 })), -1)
    );
  }, [delay, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ height: 12, borderRadius: 6, backgroundColor: color, width }, style]} />;
}

function ThinkingShimmer({ color }: { color: string }) {
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      <ShimmerBar color={color} width="92%" delay={0} />
      <ShimmerBar color={color} width="78%" delay={150} />
      <ShimmerBar color={color} width="55%" delay={300} />
    </View>
  );
}

function InlineBubbleVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });

  return (
    <View style={styles.inlineVideoWrap}>
      <VideoView
        player={player}
        style={styles.inlineVideo}
        contentFit="cover"
        nativeControls
      />
    </View>
  );
}

export default function TexaloAiScreen() {
  const router = useRouter();
  const { colors, glass, isDark, isGlassTheme, fonts } = useTheme();
  const { data: sessionData } = authClient.useSession();
  const userId = sessionData?.user?.id ?? null;

  const [mode, setMode] = useState<TexaloAiMode>('talk');
  const [messages, setMessages] = useState<TexaloMessage[]>([]);
  const [input, setInput] = useState('');
  const [stagedImage, setStagedImage] = useState<StagedImageAttachment | null>(
    null
  );
  const [stagedVideo, setStagedVideo] = useState<StagedVideoAttachment | null>(
    null
  );
  const [featuredImageModels, setFeaturedImageModels] = useState<
    TexaloAiModelOption[]
  >(DEFAULT_TEXALO_IMAGE_MODELS);
  const [featuredVideoModels, setFeaturedVideoModels] = useState<
    TexaloAiModelOption[]
  >(DEFAULT_TEXALO_VIDEO_MODELS);
  const [catalogImageModels, setCatalogImageModels] = useState<
    TexaloAiModelOption[]
  >(DEFAULT_TEXALO_IMAGE_MODELS);
  const [catalogVideoModels, setCatalogVideoModels] = useState<
    TexaloAiModelOption[]
  >(DEFAULT_TEXALO_VIDEO_MODELS);
  const [selectedImageModel, setSelectedImageModel] = useState<string>(
    DEFAULT_TEXALO_IMAGE_MODELS[0].id
  );
  const [selectedVideoModel, setSelectedVideoModel] = useState<string>(
    DEFAULT_TEXALO_VIDEO_MODELS[0].id
  );
  const [modelsModalOpen, setModelsModalOpen] = useState(false);
  const [modelsModalTab, setModelsModalTab] = useState<'image' | 'video'>(
    'image'
  );
  const [modelSearch, setModelSearch] = useState('');
  const [sending, setSending] = useState(false);
  const [statusLabel, setStatusLabel] = useState('Texalo AI is thinking...');
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const selectionRef = useRef({ start: 0, end: 0 });
  const [forcedSelection, setForcedSelection] = useState<{ start: number; end: number } | null>(null);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [modeSheetOpen, setModeSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchTexaloAiModels()
      .then((catalog) => {
        if (!active) return;
        if (catalog.featuredImageModels?.length) {
          setFeaturedImageModels(catalog.featuredImageModels);
        }
        if (catalog.featuredVideoModels?.length) {
          setFeaturedVideoModels(catalog.featuredVideoModels);
        }
        if (catalog.catalogImageModels?.length) {
          setCatalogImageModels(catalog.catalogImageModels);
        }
        if (catalog.catalogVideoModels?.length) {
          setCatalogVideoModels(catalog.catalogVideoModels);
        }
      })
      .catch(() => {
        // Keep immediate curated defaults when catalog is offline.
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedImageModelMeta = useMemo(
    () =>
      catalogImageModels.find((m) => m.id === selectedImageModel) ??
      featuredImageModels.find((m) => m.id === selectedImageModel) ??
      featuredImageModels[0] ??
      DEFAULT_TEXALO_IMAGE_MODELS[0],
    [catalogImageModels, featuredImageModels, selectedImageModel]
  );

  const selectedVideoModelMeta = useMemo(
    () =>
      catalogVideoModels.find((m) => m.id === selectedVideoModel) ??
      featuredVideoModels.find((m) => m.id === selectedVideoModel) ??
      featuredVideoModels[0] ??
      DEFAULT_TEXALO_VIDEO_MODELS[0],
    [catalogVideoModels, featuredVideoModels, selectedVideoModel]
  );

  const filteredModalModels = useMemo(() => {
    const source =
      modelsModalTab === 'video' ? catalogVideoModels : catalogImageModels;
    const q = modelSearch.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) =>
      `${item.name} ${item.id} ${item.provider} ${(item.taskTypes || []).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [catalogImageModels, catalogVideoModels, modelSearch, modelsModalTab]);

  useEffect(() => {
    let active = true;
    void loadTexaloHistory(userId).then((loaded) => {
      if (active) {
        setMessages(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length, sending]);

  const activeModeMeta = useMemo(
    () =>
      TEXALO_AI_MODES.find((item) => item.key === mode) ?? TEXALO_AI_MODES[0],
    [mode]
  );

  const handlePickImage = async () => {
    if (sending) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission required',
          'Allow photo library access to send an image to Texalo AI.'
        );
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
        base64: true,
        quality: 0.85,
      });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (!asset.base64) {
        Alert.alert(
          'Image unavailable',
          'Could not read the selected image data. Please try another photo.'
        );
        return;
      }

      setStagedVideo(null);
      setStagedImage({
        uri: asset.uri,
        base64: asset.base64,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    } catch (err) {
      Alert.alert(
        'Could not select image',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    }
  };

  const handlePickVideo = async () => {
    if (sending) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission required',
          'Allow photo library access to send a video to Texalo AI.'
        );
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsMultipleSelection: false,
        quality: 1,
        videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
        preferredAssetRepresentationMode:
          ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];

      setStagedImage(null);
      setStagedVideo({
        uri: asset.uri,
        fileName: asset.fileName?.trim() || 'ai-video.mp4',
        mimeType: asset.mimeType || 'video/mp4',
      });
      if (mode === 'talk') {
        setMode('video_edit');
      }
    } catch (err) {
      Alert.alert(
        'Could not select video',
        err instanceof Error && err.message ? err.message : 'Please try again.'
      );
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? input).trim();
    if ((!prompt && !stagedImage && !stagedVideo) || sending) return;

    const imageSnapshot = stagedImage;
    const videoSnapshot = stagedVideo;

    if (!overridePrompt) {
      setInput('');
      selectionRef.current = { start: 0, end: 0 };
    }
    setKeypadOpen(false);
    setStagedImage(null);
    setStagedVideo(null);
    setErrorBanner(null);

    const displayPrompt =
      prompt ||
      (videoSnapshot
        ? 'Analyze this video and suggest edits'
        : 'Analyze this image');

    const userMsg = createTexaloMessage({
      role: 'user',
      text: displayPrompt,
      mode,
      attachedImageUri: imageSnapshot?.uri ?? null,
      attachedVideoUri: videoSnapshot?.uri ?? null,
    });

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    void saveTexaloHistory(userId, nextHistory);
    setSending(true);
    setStatusLabel(
      mode === 'video_gen'
        ? `Generating video with ${selectedVideoModelMeta.name}...`
        : videoSnapshot
          ? 'Uploading video & analyzing with Texalo AI...'
          : mode === 'image_gen'
            ? `Generating image with ${selectedImageModelMeta.name}...`
            : 'Texalo AI is thinking...'
    );

    const activeModelForRequest =
      mode === 'video_gen'
        ? selectedVideoModel
        : mode === 'image_gen'
          ? selectedImageModel
          : undefined;

    try {
      let uploadedVideoUrl: string | undefined;
      if (videoSnapshot) {
        uploadedVideoUrl = await uploadAiVideoAsset({
          uri: videoSnapshot.uri,
          fileName: videoSnapshot.fileName,
          mimeType: videoSnapshot.mimeType,
        });
        setStatusLabel(
          mode === 'video_gen'
            ? `Rendering video with ${selectedVideoModelMeta.name}...`
            : 'Inspecting video & preparing AI response...'
        );
      }

      const result = await sendTexaloAiMessage({
        message: displayPrompt,
        mode,
        selectedModel: activeModelForRequest,
        history: messages.slice(-8).map((item) => ({
          role: item.role,
          text: item.text,
        })),
        previousInteractionId: interactionId,
        inputImageBase64: imageSnapshot?.base64,
        inputImageMime: imageSnapshot?.mimeType,
        inputVideoUrl: uploadedVideoUrl,
        inputVideoMime: videoSnapshot?.mimeType,
      });

      setInteractionId(result.interactionId);

      const aiMsg = createTexaloMessage({
        role: 'assistant',
        text: result.reply,
        mode,
        modelLabel: result.modelLabel,
        generatedImageUrl: result.generatedImageUrl,
        generatedVideoUrl: result.generatedVideoUrl,
        svgMarkup: result.svgMarkup,
        note: result.note,
      });

      const updated = [...nextHistory, aiMsg];
      setMessages(updated);
      void saveTexaloHistory(userId, updated);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach Texalo AI. Check your connection and try again.';
      setErrorBanner(msg);
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = () => {
    Alert.alert('New Texalo AI chat', 'Clear this conversation history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          setMessages([]);
          setInteractionId(null);
          setErrorBanner(null);
          void clearTexaloHistory(userId);
        },
      },
    ]);
  };

  const handleShareText = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/chats');
    }
  };

  const canSend =
    Boolean(input.trim() || stagedImage || stagedVideo) && !sending;

  const firstName = (sessionData?.user?.name || '').trim().split(/\s+/)[0] || '';
  const ActiveModeIcon = MODE_ICONS[mode] ?? MessageCircle;
  const showModelsButton = mode === 'image_gen' || mode === 'video_gen';
  const composerBg = isGlassTheme ? glass.cardBg : colors.surface;
  const composerBorder = isGlassTheme ? glass.border : colors.line;

  const insertAtCursor = (text: string, caretBack = 0) => {
    const { start, end } = selectionRef.current;
    const safeStart = Math.min(start, input.length);
    const safeEnd = Math.min(Math.max(end, safeStart), input.length);
    const next = input.slice(0, safeStart) + text + input.slice(safeEnd);
    const caret = safeStart + text.length - caretBack;
    setInput(next);
    selectionRef.current = { start: caret, end: caret };
    setForcedSelection({ start: caret, end: caret });
  };

  const backspaceAtCursor = () => {
    const { start, end } = selectionRef.current;
    const safeStart = Math.min(start, input.length);
    const safeEnd = Math.min(Math.max(end, safeStart), input.length);
    if (safeStart === safeEnd && safeStart === 0) return;
    const from = safeStart === safeEnd ? safeStart - 1 : safeStart;
    const next = input.slice(0, from) + input.slice(safeEnd);
    setInput(next);
    selectionRef.current = { start: from, end: from };
    setForcedSelection({ start: from, end: from });
  };

  const applyMathAction = (prefix: string) => {
    const body = input.replace(MATH_ACTION_PREFIX_RE, '').trimStart();
    const next = prefix + body;
    setInput(next);
    selectionRef.current = { start: next.length, end: next.length };
    setForcedSelection({ start: next.length, end: next.length });
  };

  const openMath = () => {
    setMode('study');
    setKeypadOpen(true);
    Keyboard.dismiss();
  };

  const suggestions: {
    key: string;
    title: string;
    sub: string;
    icon: LucideIcon;
    tint: string;
    onPress: () => void;
  }[] = [
    {
      key: 'math',
      title: 'Solve math',
      sub: 'Step by step, with a keypad',
      icon: Calculator,
      tint: '#5B4EF5',
      onPress: openMath,
    },
    {
      key: 'image',
      title: 'Create an image',
      sub: 'Art, logos, diagrams',
      icon: ImagePlus,
      tint: '#E0569B',
      onPress: () => setMode('image_gen'),
    },
    {
      key: 'write',
      title: 'Write a message',
      sub: 'Replies in the right tone',
      icon: PenLine,
      tint: '#1E9E6A',
      onPress: () => setMode('write_message'),
    },
    {
      key: 'video',
      title: 'Make a video',
      sub: 'Clips from a prompt',
      icon: Clapperboard,
      tint: '#E58A1F',
      onPress: () => setMode('video_gen'),
    },
  ];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView
        style={[styles.safe, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <ElegantBackdrop />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* HEADER */}
          <View style={styles.gHeader}>
            <Pressable
              onPress={handleBack}
              style={styles.gIconBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft size={24} color={colors.text} strokeWidth={2.1} />
            </Pressable>

            <Pressable
              onPress={() => setModeSheetOpen(true)}
              style={styles.gTitleBtn}
              accessibilityRole="button"
              accessibilityLabel={`Texalo, ${activeModeMeta.label}. Change tool`}
            >
              <Text style={[styles.gTitle, { color: colors.text, fontFamily: fonts.display }]}>
                Texalo
              </Text>
              <View style={styles.gTitleSubRow}>
                <Text style={[styles.gTitleSub, { color: colors.muted, fontFamily: fonts.medium }]}>
                  {activeModeMeta.label}
                </Text>
                <ChevronDown size={14} color={colors.muted} strokeWidth={2.2} />
              </View>
            </Pressable>

            <View style={styles.gHeaderRight}>
              {showModelsButton ? (
                <Pressable
                  onPress={() => {
                    setModelsModalTab(mode === 'video_gen' ? 'video' : 'image');
                    setModelsModalOpen(true);
                  }}
                  style={styles.gIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Browse image and video models"
                >
                  <Cpu size={20} color={colors.text} strokeWidth={2} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={handleClearChat}
                disabled={messages.length === 0 || sending}
                style={[
                  styles.gIconBtn,
                  { opacity: messages.length === 0 || sending ? 0.35 : 1 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Start new Texalo AI conversation"
              >
                <SquarePen size={20} color={colors.text} strokeWidth={2} />
              </Pressable>
            </View>
          </View>

          {/* MODEL STRIP FOR IMAGE / VIDEO MODES */}
          {(mode === 'image_gen' || mode === 'video_gen') && (
            <View style={styles.activeModelsStripWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modesRow}
              >
                {(mode === 'video_gen' ? featuredVideoModels : featuredImageModels).map((m) => {
                  const isSelected =
                    mode === 'video_gen'
                      ? selectedVideoModel === m.id
                      : selectedImageModel === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => {
                        if (mode === 'video_gen') {
                          setSelectedVideoModel(m.id);
                        } else {
                          setSelectedImageModel(m.id);
                        }
                      }}
                      style={[
                        styles.modelPill,
                        {
                          backgroundColor: isSelected ? colors.text : composerBg,
                          borderColor: isSelected ? colors.text : colors.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modelPillTitle,
                          { color: isSelected ? colors.background : colors.text },
                        ]}
                      >
                        {m.name}
                      </Text>
                      <Text
                        style={[
                          styles.modelPillSub,
                          { color: isSelected ? colors.background : colors.muted, opacity: isSelected ? 0.75 : 1 },
                        ]}
                      >
                        {m.provider}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => {
                    setModelsModalTab(mode === 'video_gen' ? 'video' : 'image');
                    setModelsModalOpen(true);
                  }}
                  style={[styles.modelPill, { backgroundColor: colors.accentSoft, borderColor: colors.line }]}
                >
                  <Text style={[styles.modelPillTitle, { color: colors.accentText }]}>
                    All{' '}
                    {mode === 'video_gen'
                      ? `${catalogVideoModels.length} video`
                      : `${catalogImageModels.length} image`}
                  </Text>
                  <Text style={[styles.modelPillSub, { color: colors.muted }]}>Browse catalog</Text>
                </Pressable>
              </ScrollView>
            </View>
          )}

          {errorBanner ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.surface, borderColor: colors.danger },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>{errorBanner}</Text>
            </View>
          ) : null}

          {/* CONVERSATION / GREETING */}
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={[
              styles.gScroll,
              messages.length === 0 && styles.gScrollEmpty,
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.length === 0 ? (
              <View style={styles.gEmpty}>
                <View style={styles.gGreeting}>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={[styles.gHello, { color: colors.accentText, fontFamily: fonts.display }]}
                  >
                    {firstName ? `Hello, ${firstName}` : 'Hello there'}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={[styles.gHelloSub, { color: colors.muted, fontFamily: fonts.display }]}
                  >
                    What should we work on today?
                  </Text>
                </View>

                <View style={styles.gCards}>
                  {suggestions.map((s) => {
                    const Icon = s.icon;
                    return (
                      <Pressable
                        key={s.key}
                        onPress={s.onPress}
                        style={({ pressed }) => [
                          styles.gCard,
                          {
                            backgroundColor: composerBg,
                            borderColor: composerBorder,
                            transform: [{ scale: pressed ? 0.98 : 1 }],
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${s.title}. ${s.sub}`}
                      >
                        <View style={[styles.gCardIcon, { backgroundColor: `${s.tint}1F` }]}>
                          <Icon size={18} color={s.tint} strokeWidth={2.2} />
                        </View>
                        <Text style={[styles.gCardTitle, { color: colors.text, fontFamily: fonts.semibold }]}>
                          {s.title}
                        </Text>
                        <Text style={[styles.gCardSub, { color: colors.muted, fontFamily: fonts.regular }]}>
                          {s.sub}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.gTry}>
                  <Text style={[styles.gTryLabel, { color: colors.muted, fontFamily: fonts.semibold }]}>
                    TRY ASKING · {activeModeMeta.label.toUpperCase()}
                  </Text>
                  {activeModeMeta.starters.map((starter) => (
                    <Pressable
                      key={starter}
                      onPress={() => {
                        void handleSend(starter);
                      }}
                      style={({ pressed }) => [
                        styles.gTryRow,
                        { borderColor: colors.line, opacity: pressed ? 0.6 : 1 },
                      ]}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[styles.gTryText, { color: colors.text, fontFamily: fonts.regular }]}
                        numberOfLines={2}
                      >
                        {starter}
                      </Text>
                      <ArrowUpRight size={16} color={colors.muted} strokeWidth={2} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                if (isUser) {
                  return (
                    <View key={msg.id} style={styles.gUserRow}>
                      {msg.attachedImageUri ? (
                        <Image
                          source={{ uri: msg.attachedImageUri }}
                          style={styles.gUserMedia}
                          contentFit="cover"
                        />
                      ) : null}
                      {msg.attachedVideoUri ? (
                        <View style={styles.gUserMedia}>
                          <InlineBubbleVideo uri={msg.attachedVideoUri} />
                        </View>
                      ) : null}
                      <View
                        style={[
                          styles.gUserBubble,
                          { backgroundColor: isDark ? 'rgba(255,255,255,0.09)' : colors.surfaceStrong },
                        ]}
                      >
                        <Text
                          selectable
                          style={[styles.gUserText, { color: colors.text, fontFamily: fonts.regular }]}
                        >
                          {msg.text}
                        </Text>
                      </View>
                    </View>
                  );
                }

                const solution = parseMathSolution(msg.text);
                return (
                  <View key={msg.id} style={styles.gAiRow}>
                    <View style={[styles.gAvatar, { backgroundColor: colors.accent }]}>
                      <Sparkles size={15} color={colors.onAccent} strokeWidth={2.3} />
                    </View>
                    <View style={styles.gAiBody}>
                      {msg.generatedImageUrl ? (
                        <Image
                          source={{ uri: msg.generatedImageUrl }}
                          style={styles.gAiMedia}
                          contentFit="contain"
                        />
                      ) : null}
                      {msg.generatedVideoUrl ? (
                        <View style={styles.gAiMedia}>
                          <InlineBubbleVideo uri={msg.generatedVideoUrl} />
                        </View>
                      ) : null}
                      {msg.svgMarkup ? (
                        <View style={[styles.gDiagram, { borderColor: colors.line }]}>
                          <SvgXml xml={msg.svgMarkup} width="100%" height={220} />
                        </View>
                      ) : null}
                      {msg.modelLabel && (msg.generatedImageUrl || msg.generatedVideoUrl) ? (
                        <View style={[styles.generatedModelBadge, { backgroundColor: colors.accentSoft }]}>
                          <CheckCircle2 size={12} color={colors.accentText} />
                          <Text style={[styles.generatedModelBadgeText, { color: colors.accentText }]}>
                            {msg.modelLabel} · Saved
                          </Text>
                        </View>
                      ) : null}

                      {solution ? <MathSolutionView solution={solution} /> : <AiMarkdown text={msg.text} />}

                      {msg.note ? (
                        <Text style={[styles.noteCaption, { color: colors.muted }]}>{msg.note}</Text>
                      ) : null}

                      <View style={styles.gActions}>
                        <Pressable
                          onPress={() => {
                            void handleShareText(msg.text);
                          }}
                          style={styles.gActionBtn}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel="Share or copy answer"
                        >
                          <Share2 size={16} color={colors.muted} strokeWidth={2} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            void handleSend('Explain that even more simply');
                          }}
                          disabled={sending}
                          style={[styles.gActionPill, { borderColor: colors.line }]}
                          accessibilityRole="button"
                        >
                          <Text style={[styles.gActionText, { color: colors.muted, fontFamily: fonts.medium }]}>
                            Simpler
                          </Text>
                        </Pressable>
                        {msg.mode === 'study' ? (
                          <Pressable
                            onPress={() => {
                              void handleSend('Give me a similar practice problem, then solve it step by step');
                            }}
                            disabled={sending}
                            style={[styles.gActionPill, { borderColor: colors.line }]}
                            accessibilityRole="button"
                          >
                            <Text style={[styles.gActionText, { color: colors.muted, fontFamily: fonts.medium }]}>
                              Practice problem
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })
            )}

            {sending ? (
              <View style={styles.gAiRow}>
                <View style={[styles.gAvatar, { backgroundColor: colors.accent }]}>
                  <Sparkles size={15} color={colors.onAccent} strokeWidth={2.3} />
                </View>
                <View style={[styles.gAiBody, styles.gThinking]}>
                  <Text style={[styles.gThinkingLabel, { color: colors.muted, fontFamily: fonts.medium }]}>
                    {statusLabel}
                  </Text>
                  <ThinkingShimmer color={colors.accent} />
                  {mode === 'image_gen' || mode === 'video_gen' ? (
                    <Text style={[styles.gThinkingLabel, { color: colors.muted, fontSize: 12 }]}>
                      Generated media is saved to this chat.
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* COMPOSER */}
          <View style={styles.gComposerWrap}>
            <View style={[styles.gComposer, { backgroundColor: composerBg, borderColor: composerBorder }]}>
              {stagedImage || stagedVideo ? (
                <View style={[styles.gStaged, { backgroundColor: colors.accentSoft }]}>
                  {stagedImage ? (
                    <Image source={{ uri: stagedImage.uri }} style={styles.stagedThumb} contentFit="cover" />
                  ) : (
                    <View style={[styles.stagedVideoIcon, { backgroundColor: colors.surface }]}>
                      <VideoIcon size={18} color={colors.accentText} />
                    </View>
                  )}
                  <Text style={[styles.stagedLabel, { color: colors.text }]} numberOfLines={1}>
                    {stagedImage
                      ? mode === 'study'
                        ? 'Photo of your problem'
                        : 'Image attached'
                      : stagedVideo?.fileName || 'Video attached'}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setStagedImage(null);
                      setStagedVideo(null);
                    }}
                    style={[styles.stagedClose, { backgroundColor: colors.surface }]}
                    accessibilityRole="button"
                    accessibilityLabel="Remove attachment"
                  >
                    <X size={15} color={colors.text} />
                  </Pressable>
                </View>
              ) : null}

              <TextInput
                ref={inputRef}
                style={[
                  styles.gInput,
                  { color: colors.text, fontFamily: mode === 'study' ? fonts.medium : fonts.regular },
                ]}
                placeholder={
                  mode === 'write_message'
                    ? 'Describe the message to write'
                    : mode === 'study'
                      ? 'Type or build an equation, e.g. 2x + 3 = 11'
                      : mode === 'image_gen'
                        ? `Describe an image (${selectedImageModelMeta.name})`
                        : mode === 'video_gen'
                          ? `Describe a video (${selectedVideoModelMeta.name})`
                          : mode === 'video_edit'
                            ? 'Attach a video and describe edits'
                            : 'Ask Texalo'
                }
                placeholderTextColor={colors.muted}
                value={input}
                onChangeText={setInput}
                onSelectionChange={(e) => {
                  selectionRef.current = e.nativeEvent.selection;
                  if (forcedSelection) setForcedSelection(null);
                }}
                selection={forcedSelection ?? undefined}
                showSoftInputOnFocus={!keypadOpen}
                multiline
                maxLength={4000}
                editable={!sending}
              />

              <View style={styles.gComposerRow}>
                <Pressable
                  onPress={() => {
                    void handlePickImage();
                  }}
                  disabled={sending}
                  style={[styles.gToolBtn, { borderColor: colors.line }]}
                  accessibilityRole="button"
                  accessibilityLabel={mode === 'study' ? 'Attach a photo of a problem' : 'Attach image'}
                >
                  {mode === 'study' ? (
                    <Camera size={18} color={colors.text} strokeWidth={2} />
                  ) : (
                    <ImageIcon size={18} color={colors.text} strokeWidth={2} />
                  )}
                </Pressable>
                {mode !== 'study' ? (
                  <Pressable
                    onPress={() => {
                      void handlePickVideo();
                    }}
                    disabled={sending}
                    style={[styles.gToolBtn, { borderColor: colors.line }]}
                    accessibilityRole="button"
                    accessibilityLabel="Attach video"
                  >
                    <VideoIcon size={18} color={colors.text} strokeWidth={2} />
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => setModeSheetOpen(true)}
                  style={[styles.gModePill, { borderColor: colors.line }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Tool: ${activeModeMeta.label}. Change tool`}
                >
                  <ActiveModeIcon size={15} color={colors.accentText} strokeWidth={2.2} />
                  <Text
                    style={[styles.gModePillText, { color: colors.text, fontFamily: fonts.semibold }]}
                    numberOfLines={1}
                  >
                    {activeModeMeta.label}
                  </Text>
                  <ChevronDown size={14} color={colors.muted} strokeWidth={2.2} />
                </Pressable>

                {mode === 'study' ? (
                  <Pressable
                    onPress={() => {
                      if (keypadOpen) {
                        setKeypadOpen(false);
                        setTimeout(() => inputRef.current?.focus(), 50);
                      } else {
                        Keyboard.dismiss();
                        setKeypadOpen(true);
                      }
                    }}
                    style={[
                      styles.gToolBtn,
                      {
                        borderColor: keypadOpen ? colors.accent : colors.line,
                        backgroundColor: keypadOpen ? colors.accentSoft : 'transparent',
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={keypadOpen ? 'Use the phone keyboard' : 'Open the math keypad'}
                  >
                    {keypadOpen ? (
                      <KeyboardIcon size={18} color={colors.accentText} strokeWidth={2} />
                    ) : (
                      <Sigma size={18} color={colors.text} strokeWidth={2} />
                    )}
                  </Pressable>
                ) : null}

                <View style={styles.flex} />

                <Pressable
                  onPress={() => {
                    void handleSend();
                  }}
                  disabled={!canSend}
                  style={[
                    styles.gSend,
                    { backgroundColor: canSend ? colors.accent : colors.surfaceStrong },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Send to Texalo AI"
                >
                  {sending ? (
                    <ActivityIndicator size="small" color={colors.onAccent} />
                  ) : (
                    <ArrowUp size={20} color={canSend ? colors.onAccent : colors.muted} strokeWidth={2.4} />
                  )}
                </Pressable>
              </View>
            </View>

            {mode === 'study' && keypadOpen ? (
              <MathKeypad
                onInsert={insertAtCursor}
                onBackspace={backspaceAtCursor}
                onAction={applyMathAction}
              />
            ) : null}
          </View>
        </KeyboardAvoidingView>

        {/* TOOL PICKER SHEET */}
        <Modal
          visible={modeSheetOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setModeSheetOpen(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setModeSheetOpen(false)}>
            <Pressable
              style={[styles.gSheet, { backgroundColor: colors.surface, borderColor: composerBorder }]}
              onPress={() => {}}
            >
              <View style={[styles.gSheetGrip, { backgroundColor: colors.line }]} />
              <Text style={[styles.gSheetTitle, { color: colors.text, fontFamily: fonts.display }]}>Tools</Text>
              {TEXALO_AI_MODES.map((item) => {
                const Icon = MODE_ICONS[item.key] ?? MessageCircle;
                const on = item.key === mode;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => {
                      setMode(item.key);
                      setModeSheetOpen(false);
                      if (item.key === 'study') {
                        setKeypadOpen(true);
                        Keyboard.dismiss();
                      } else {
                        setKeypadOpen(false);
                      }
                    }}
                    style={({ pressed }) => [
                      styles.gSheetRow,
                      { backgroundColor: on ? colors.accentSoft : pressed ? colors.surfaceStrong : 'transparent' },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <View style={[styles.gSheetIcon, { backgroundColor: on ? colors.accent : colors.surfaceStrong }]}>
                      <Icon size={18} color={on ? colors.onAccent : colors.accentText} strokeWidth={2.2} />
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.gSheetRowTitle, { color: colors.text, fontFamily: fonts.semibold }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.gSheetRowSub, { color: colors.muted, fontFamily: fonts.regular }]}>
                        {item.subtitle}
                      </Text>
                    </View>
                    {on ? <CheckCircle2 size={18} color={colors.accentText} /> : null}
                  </Pressable>
                );
              })}
            </Pressable>
          </Pressable>
        </Modal>

        {/* IMAGE & VIDEO MODELS BROWSER MODAL */}
        <Modal
          visible={modelsModalOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setModelsModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <SafeAreaView
              style={[
                styles.modelsModalSheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: isGlassTheme ? glass.border : colors.line,
                },
              ]}
              edges={['bottom']}
            >
              <View style={styles.modelsModalHeader}>
                <Text style={[styles.modelsModalTitle, { color: colors.text }]}>
                  Image & Video Models
                </Text>
                <Pressable
                  onPress={() => setModelsModalOpen(false)}
                  style={[
                    styles.stagedClose,
                    { backgroundColor: colors.accentSoft },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Close models browser"
                >
                  <X size={18} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.modalTabsRow}>
                <FilterChip
                  label={`Image Models (${catalogImageModels.length})`}
                  selected={modelsModalTab === 'image'}
                  onPress={() => setModelsModalTab('image')}
                />
                <FilterChip
                  label={`Video Models (${catalogVideoModels.length})`}
                  selected={modelsModalTab === 'video'}
                  onPress={() => setModelsModalTab('video')}
                />
              </View>

              <View
                style={[
                  styles.modalSearchWrap,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.line,
                  },
                ]}
              >
                <Search size={16} color={colors.muted} />
                <TextInput
                  style={[styles.modalSearchInput, { color: colors.text }]}
                  placeholder={
                    modelsModalTab === 'image'
                      ? 'Search Nano Banana, GPT Image, FLUX, Seedream...'
                      : 'Search Gemini Omni, Veo, Kling, Wan, Grok...'
                  }
                  placeholderTextColor={colors.muted}
                  value={modelSearch}
                  onChangeText={setModelSearch}
                />
              </View>

              <FlatList
                data={filteredModalModels}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.modalListContent}
                renderItem={({ item }) => {
                  const selected =
                    modelsModalTab === 'video'
                      ? selectedVideoModel === item.id
                      : selectedImageModel === item.id;
                  return (
                    <Pressable
                      onPress={() => {
                        if (modelsModalTab === 'video') {
                          setSelectedVideoModel(item.id);
                          setMode('video_gen');
                        } else {
                          setSelectedImageModel(item.id);
                          setMode('image_gen');
                        }
                        setModelsModalOpen(false);
                      }}
                      style={[
                        styles.modalModelRow,
                        {
                          backgroundColor: selected
                            ? colors.accentSoft
                            : colors.background,
                          borderColor: selected ? colors.accent : colors.line,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.modalModelTitleRow}>
                          <Text
                            style={[
                              styles.modalModelName,
                              { color: colors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          <View
                            style={[
                              styles.providerChip,
                              { backgroundColor: colors.accentSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.providerChipText,
                                { color: colors.accentText },
                              ]}
                            >
                              {item.provider}
                            </Text>
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.modalModelId,
                            { color: colors.muted },
                          ]}
                          numberOfLines={1}
                        >
                          {item.id}
                          {item.pricingDesc || item.pricingHint
                            ? ` · ${item.pricingDesc || item.pricingHint}`
                            : ''}
                        </Text>
                      </View>
                      {selected ? (
                        <View
                          style={[
                            styles.selectedTag,
                            { backgroundColor: colors.accent },
                          ]}
                        >
                          <Text
                            style={[
                              styles.selectedTagText,
                              { color: colors.onAccent },
                            ]}
                          >
                            Active
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  gHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 4,
  },
  gIconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  gTitleBtn: { flex: 1, alignItems: 'center' },
  gTitle: { fontSize: 18, letterSpacing: -0.4, fontFamily: tf.regular },
  gTitleSubRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  gTitleSub: { fontSize: 12, fontFamily: tf.regular },
  gHeaderRight: { flexDirection: 'row', alignItems: 'center', minWidth: 40, justifyContent: 'flex-end' },
  gScroll: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 20, gap: 22 },
  gScrollEmpty: { flexGrow: 1, justifyContent: 'center' },
  gEmpty: { gap: 26 },
  gGreeting: { gap: 4 },
  gHello: { fontSize: 34, lineHeight: 40, letterSpacing: -1.2, fontFamily: tf.regular },
  gHelloSub: { fontSize: 26, lineHeight: 32, letterSpacing: -0.8, fontFamily: tf.regular },
  gCards: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gCard: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
    minHeight: 118,
  },
  gCardIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  gCardTitle: { fontSize: 15, fontFamily: tf.regular },
  gCardSub: { fontSize: 13, lineHeight: 18, fontFamily: tf.regular },
  gTry: { gap: 2 },
  gTryLabel: { fontSize: 11, letterSpacing: 1.1, marginBottom: 6, fontFamily: tf.regular },
  gTryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  gTryText: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: tf.regular },
  gUserRow: { alignItems: 'flex-end', gap: 6, paddingLeft: 48 },
  gUserMedia: { width: 200, height: 200, borderRadius: 18, overflow: 'hidden' },
  gUserBubble: { borderRadius: 22, borderTopRightRadius: 6, paddingHorizontal: 16, paddingVertical: 11 },
  gUserText: { fontSize: 16, lineHeight: 23, fontFamily: tf.regular },
  gAiRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  gAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  gAiBody: { flex: 1, gap: 12, minWidth: 0 },
  gAiMedia: { width: '100%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden' },
  gDiagram: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: '#FFFFFF',
    padding: 8,
    overflow: 'hidden',
  },
  gActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  gActionBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  gActionPill: { height: 30, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, justifyContent: 'center' },
  gActionText: { fontSize: 13, fontFamily: tf.regular },
  gThinking: { gap: 10, paddingTop: 4 },
  gThinkingLabel: { fontSize: 14, fontFamily: tf.regular },
  gComposerWrap: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, gap: 8 },
  gComposer: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 8,
    gap: 4,
    shadowColor: '#111116',
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  gStaged: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    padding: 6,
    margin: 4,
  },
  gInput: {
    fontSize: 16,
    lineHeight: 22,
    minHeight: 44,
    maxHeight: 140,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
    textAlignVertical: 'top',
    fontFamily: tf.regular,
  },
  gComposerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gToolBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    borderWidth: 1,
    maxWidth: 170,
  },
  gModePillText: { fontSize: 13, flexShrink: 1, fontFamily: tf.regular },
  gSend: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  gSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 2,
  },
  gSheetGrip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 8 },
  gSheetTitle: { fontSize: 20, letterSpacing: -0.4, paddingHorizontal: 8, paddingBottom: 8, fontFamily: tf.regular },
  gSheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16 },
  gSheetIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  gSheetRowTitle: { fontSize: 15, fontFamily: tf.regular },
  gSheetRowSub: { fontSize: 12.5, lineHeight: 17, fontFamily: tf.regular },
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sparkBadge: {
    width: 24,
    height: 24,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: tf.bold,
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: tf.regular,
  },
  modesWrap: {
    paddingVertical: 10,
  },
  modesRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 13,
    fontFamily: tf.medium,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 12,
  },
  heroCard: {
    padding: 22,
    alignItems: 'center',
    marginTop: 8,
  },
  heroOrb: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 22,
    fontFamily: tf.display,
  },
  heroSub: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 18,
    fontFamily: tf.regular,
  },
  startersWrap: {
    width: '100%',
    gap: 9,
  },
  starterPill: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  starterText: {
    fontSize: 14,
    fontFamily: tf.semibold,
  },
  bubbleWrap: {
    width: '100%',
  },
  userAlign: {
    alignItems: 'flex-end',
  },
  aiAlign: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '88%',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 20,
    gap: 9,
  },
  userBubble: {
    borderBottomRightRadius: 6,
  },
  aiBubble: {
    borderBottomLeftRadius: 6,
    borderWidth: 1,
  },
  bubbleMediaImg: {
    width: 240,
    height: 180,
    borderRadius: 16,
    backgroundColor: '#12111D',
  },
  inlineVideoWrap: {
    width: 240,
    height: 170,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0A0911',
  },
  inlineVideo: {
    width: '100%',
    height: '100%',
  },
  svgDiagramCard: {
    width: 260,
    minHeight: 220,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: 8,
    overflow: 'hidden',
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: tf.regular,
  },
  noteCaption: {
    fontSize: 12,
    fontStyle: 'italic',
    fontFamily: tf.regular,
  },
  bubbleActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  actionChipText: {
    fontSize: 12,
    fontFamily: tf.bold,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thinkingText: {
    fontSize: 13.5,
    fontFamily: tf.regular,
  },
  stagedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stagedThumb: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  stagedVideoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stagedLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: tf.semibold,
  },
  stagedClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  mediaAttachBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: tf.regular,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modelsHeaderBtn: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modelsHeaderText: {
    fontSize: 13,
    fontFamily: tf.bold,
  },
  activeModelsStripWrap: {
    paddingBottom: 8,
  },
  modelPill: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 40,
    justifyContent: 'center',
  },
  modelPillTitle: {
    fontSize: 13,
    fontFamily: tf.bold,
  },
  modelPillSub: {
    fontSize: 11,
    fontFamily: tf.medium,
    marginTop: 1,
  },
  modelsSectionCard: {
    padding: 15,
    gap: 11,
  },
  modelsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modelsSectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  modelsSectionTitle: {
    fontSize: 14.5,
    fontFamily: tf.bold,
  },
  modelsSeeAll: {
    fontSize: 13,
    fontFamily: tf.bold,
  },
  modelsShowcaseList: {
    gap: 9,
  },
  modelGridCard: {
    width: 148,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 15,
    borderWidth: 1,
    gap: 3,
  },
  modelCardName: {
    fontSize: 13.5,
    fontFamily: tf.bold,
  },
  modelCardMeta: {
    fontSize: 11.5,
    fontFamily: tf.medium,
  },
  generatedModelBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  generatedModelBadgeText: {
    fontSize: 11,
    fontFamily: tf.bold,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(12,10,24,0.52)',
  },
  modelsModalSheet: {
    maxHeight: '84%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  modelsModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  modelsModalTitle: {
    fontSize: 19,
    fontFamily: tf.bold,
  },
  modalTabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: tf.regular,
  },
  modalListContent: {
    paddingHorizontal: 18,
    paddingBottom: 26,
    gap: 9,
  },
  modalModelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  modalModelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalModelName: {
    fontSize: 14.5,
    fontFamily: tf.bold,
    flexShrink: 1,
  },
  providerChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  providerChipText: {
    fontSize: 11,
    fontFamily: tf.bold,
  },
  modalModelId: {
    fontSize: 12,
    marginTop: 3,
    fontFamily: tf.regular,
  },
  selectedTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  selectedTagText: {
    fontSize: 11.5,
    fontFamily: tf.bold,
  },
});
