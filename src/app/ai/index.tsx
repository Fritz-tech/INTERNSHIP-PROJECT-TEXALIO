import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import {
  CheckCircle2,
  ChevronLeft,
  Cpu,
  Film,
  Image as ImageIcon,
  RotateCcw,
  Search,
  Send,
  Share2,
  Sparkles,
  Video as VideoIcon,
  X,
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
import { SvgXml } from 'react-native-svg';

import {
  ElegantBackdrop,
  FilterChip,
  GlassSurface,
} from '@/components/GlassUI';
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
  const { colors, glass, isDark, isGlassTheme } = useTheme();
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
    }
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
          {/* TOP HEADER */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
                borderBottomColor: isGlassTheme ? glass.border : colors.line,
              },
            ]}
          >
            <Pressable
              onPress={handleBack}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: isGlassTheme
                    ? glass.pillBg
                    : colors.accentSoft,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
            </Pressable>

            <View style={styles.headerCenter}>
              <View style={styles.titleRow}>
                <View
                  style={[styles.sparkBadge, { backgroundColor: colors.accent }]}
                >
                  <Sparkles
                    size={14}
                    color={colors.onAccent}
                    strokeWidth={2.3}
                  />
                </View>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  Texalo AI
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                setModelsModalTab(mode === 'video_gen' ? 'video' : 'image');
                setModelsModalOpen(true);
              }}
              style={[
                styles.modelsHeaderBtn,
                {
                  backgroundColor: isGlassTheme
                    ? glass.pillBg
                    : colors.accentSoft,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Browse image and video models"
            >
              <Cpu size={15} color={colors.accentText} strokeWidth={2.2} />
              <Text
                style={[styles.modelsHeaderText, { color: colors.accentText }]}
              >
                Models
              </Text>
            </Pressable>

            <Pressable
              onPress={handleClearChat}
              disabled={messages.length === 0 || sending}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: isGlassTheme
                    ? glass.pillBg
                    : colors.accentSoft,
                  opacity: messages.length === 0 || sending ? 0.45 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Start new Texalo AI conversation"
            >
              <RotateCcw size={18} color={colors.accentText} strokeWidth={2.1} />
            </Pressable>
          </View>

          {/* MODE SELECTOR */}
          <View style={styles.modesWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modesRow}
            >
              {TEXALO_AI_MODES.map((item) => (
                <FilterChip
                  key={item.key}
                  label={item.label}
                  selected={mode === item.key}
                  onPress={() => setMode(item.key)}
                />
              ))}
            </ScrollView>
          </View>

          {/* CONTEXTUAL ACTIVE MODEL STRIP FOR IMAGE / VIDEO MODES */}
          {(mode === 'image_gen' || mode === 'video_gen') && (
            <View style={styles.activeModelsStripWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modesRow}
              >
                {(mode === 'video_gen'
                  ? featuredVideoModels
                  : featuredImageModels
                ).map((m) => {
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
                          backgroundColor: isSelected
                            ? colors.accent
                            : isGlassTheme
                              ? glass.cardBg
                              : colors.surface,
                          borderColor: isSelected ? colors.accent : colors.line,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modelPillTitle,
                          { color: isSelected ? colors.onAccent : colors.text },
                        ]}
                      >
                        {m.name}
                      </Text>
                      <Text
                        style={[
                          styles.modelPillSub,
                          {
                            color: isSelected
                              ? 'rgba(255,255,255,0.85)'
                              : colors.muted,
                          },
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
                  style={[
                    styles.modelPill,
                    {
                      backgroundColor: colors.accentSoft,
                      borderColor: colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modelPillTitle,
                      { color: colors.accentText },
                    ]}
                  >
                    All{' '}
                    {mode === 'video_gen'
                      ? `${catalogVideoModels.length} Video`
                      : `${catalogImageModels.length} Image`}
                  </Text>
                  <Text style={[styles.modelPillSub, { color: colors.muted }]}>
                    Browse catalog
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          )}

          {errorBanner ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.danger,
                },
              ]}
            >
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {errorBanner}
              </Text>
            </View>
          ) : null}

          {/* CHAT MESSAGES / EMPTY WELCOME */}
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.length === 0 ? (
              <>
                <GlassSurface style={styles.heroCard} borderRadius={24}>
                  <View
                    style={[
                      styles.heroOrb,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Sparkles
                      size={30}
                      color={colors.accentText}
                      strokeWidth={2.2}
                    />
                  </View>
                  <Text style={[styles.heroTitle, { color: colors.text }]}>
                    Texalo AI
                  </Text>
                  <Text style={[styles.heroSub, { color: colors.muted }]}>
                    Ask questions, solve math with diagrams, generate HD images
                    & videos, write messages, or upload photos and videos.
                  </Text>

                  <View style={styles.startersWrap}>
                    {activeModeMeta.starters.map((starter) => (
                      <Pressable
                        key={starter}
                        onPress={() => {
                          void handleSend(starter);
                        }}
                        style={({ pressed }) => [
                          styles.starterPill,
                          {
                            backgroundColor: isGlassTheme
                              ? glass.pillBg
                              : colors.accentSoft,
                            borderColor: isGlassTheme
                              ? glass.border
                              : colors.line,
                          },
                          pressed && { opacity: 0.78 },
                        ]}
                      >
                        <Text
                          style={[styles.starterText, { color: colors.text }]}
                        >
                          {starter}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </GlassSurface>

                {/* IMAGE GENERATION MODELS DIRECTORY */}
                <GlassSurface style={styles.modelsSectionCard} borderRadius={20}>
                  <View style={styles.modelsSectionHeader}>
                    <View style={styles.modelsSectionTitleRow}>
                      <ImageIcon size={16} color={colors.accentText} />
                      <Text
                        style={[
                          styles.modelsSectionTitle,
                          { color: colors.text },
                        ]}
                      >
                        Image Generation Models
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setModelsModalTab('image');
                        setModelsModalOpen(true);
                      }}
                    >
                      <Text
                        style={[
                          styles.modelsSeeAll,
                          { color: colors.accentText },
                        ]}
                      >
                        View all ({catalogImageModels.length})
                      </Text>
                    </Pressable>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.modelsShowcaseList}
                  >
                    {featuredImageModels.map((item) => {
                      const active =
                        selectedImageModel === item.id && mode === 'image_gen';
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            setSelectedImageModel(item.id);
                            setMode('image_gen');
                          }}
                          style={[
                            styles.modelGridCard,
                            {
                              backgroundColor: active
                                ? colors.accent
                                : isGlassTheme
                                  ? glass.pillBg
                                  : colors.background,
                              borderColor: active ? colors.accent : colors.line,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.modelCardName,
                              { color: active ? colors.onAccent : colors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          <Text
                            style={[
                              styles.modelCardMeta,
                              {
                                color: active
                                  ? 'rgba(255,255,255,0.85)'
                                  : colors.muted,
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {item.provider}
                            {item.pricingHint ? ` · ${item.pricingHint}` : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </GlassSurface>

                {/* VIDEO GENERATION MODELS DIRECTORY */}
                <GlassSurface style={styles.modelsSectionCard} borderRadius={20}>
                  <View style={styles.modelsSectionHeader}>
                    <View style={styles.modelsSectionTitleRow}>
                      <Film size={16} color={colors.accentText} />
                      <Text
                        style={[
                          styles.modelsSectionTitle,
                          { color: colors.text },
                        ]}
                      >
                        Video Generation Models
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setModelsModalTab('video');
                        setModelsModalOpen(true);
                      }}
                    >
                      <Text
                        style={[
                          styles.modelsSeeAll,
                          { color: colors.accentText },
                        ]}
                      >
                        View all ({catalogVideoModels.length})
                      </Text>
                    </Pressable>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.modelsShowcaseList}
                  >
                    {featuredVideoModels.map((item) => {
                      const active =
                        selectedVideoModel === item.id && mode === 'video_gen';
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            setSelectedVideoModel(item.id);
                            setMode('video_gen');
                          }}
                          style={[
                            styles.modelGridCard,
                            {
                              backgroundColor: active
                                ? colors.accent
                                : isGlassTheme
                                  ? glass.pillBg
                                  : colors.background,
                              borderColor: active ? colors.accent : colors.line,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.modelCardName,
                              { color: active ? colors.onAccent : colors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          <Text
                            style={[
                              styles.modelCardMeta,
                              {
                                color: active
                                  ? 'rgba(255,255,255,0.85)'
                                  : colors.muted,
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {item.provider}
                            {item.pricingHint ? ` · ${item.pricingHint}` : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </GlassSurface>
              </>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.bubbleWrap,
                      isUser ? styles.userAlign : styles.aiAlign,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isUser
                          ? [
                              styles.userBubble,
                              { backgroundColor: colors.accent },
                            ]
                          : [
                              styles.aiBubble,
                              {
                                backgroundColor: isGlassTheme
                                  ? glass.cardBg
                                  : colors.bubbleIn,
                                borderColor: isGlassTheme
                                  ? glass.border
                                  : colors.line,
                              },
                            ],
                      ]}
                    >
                      {msg.attachedImageUri ? (
                        <Image
                          source={{ uri: msg.attachedImageUri }}
                          style={styles.bubbleMediaImg}
                          contentFit="cover"
                        />
                      ) : null}

                      {msg.attachedVideoUri ? (
                        <InlineBubbleVideo uri={msg.attachedVideoUri} />
                      ) : null}

                      {msg.generatedImageUrl ? (
                        <Image
                          source={{ uri: msg.generatedImageUrl }}
                          style={styles.bubbleMediaImg}
                          contentFit="contain"
                        />
                      ) : null}

                      {msg.generatedVideoUrl ? (
                        <InlineBubbleVideo uri={msg.generatedVideoUrl} />
                      ) : null}

                      {msg.svgMarkup ? (
                        <View style={styles.svgDiagramCard}>
                          <SvgXml
                            xml={msg.svgMarkup}
                            width="100%"
                            height={220}
                          />
                        </View>
                      ) : null}

                      {!isUser &&
                      msg.modelLabel &&
                      (msg.generatedImageUrl || msg.generatedVideoUrl) ? (
                        <View
                          style={[
                            styles.generatedModelBadge,
                            {
                              backgroundColor: colors.accentTint5,
                              borderColor: colors.accentBorder5,
                              borderWidth: 1,
                            },
                          ]}
                        >
                          <CheckCircle2 size={12} color={colors.onlineText} />
                          <Text
                            style={[
                              styles.generatedModelBadgeText,
                              { color: colors.accentText },
                            ]}
                          >
                            {msg.modelLabel} · Saved
                          </Text>
                        </View>
                      ) : null}

                      <Text
                        selectable
                        style={[
                          styles.bubbleText,
                          { color: isUser ? colors.onAccent : colors.text },
                        ]}
                      >
                        {msg.text}
                      </Text>

                      {msg.note ? (
                        <Text
                          style={[styles.noteCaption, { color: colors.muted }]}
                        >
                          {msg.note}
                        </Text>
                      ) : null}

                      {!isUser ? (
                        <View style={styles.bubbleActions}>
                          <Pressable
                            onPress={() => {
                              void handleShareText(msg.text);
                            }}
                            style={[
                              styles.actionChip,
                              { backgroundColor: colors.accentSoft },
                            ]}
                          >
                            <Share2 size={12} color={colors.accentText} />
                            <Text
                              style={[
                                styles.actionChipText,
                                { color: colors.accentText },
                              ]}
                            >
                              Share / Copy
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => {
                              void handleSend(
                                'Explain that even more simply'
                              );
                            }}
                            style={[
                              styles.actionChip,
                              { backgroundColor: colors.accentSoft },
                            ]}
                          >
                            <Text
                              style={[
                                styles.actionChipText,
                                { color: colors.accentText },
                              ]}
                            >
                              Simplify
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}

            {sending ? (
              <View style={[styles.bubbleWrap, styles.aiAlign]}>
                <View
                  style={[
                    styles.bubble,
                    styles.aiBubble,
                    styles.thinkingRow,
                    {
                      backgroundColor: isGlassTheme
                        ? glass.cardBg
                        : colors.bubbleIn,
                      borderColor: isGlassTheme ? glass.border : colors.line,
                    },
                  ]}
                >
                  <ActivityIndicator size="small" color={colors.accentText} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.thinkingText, { color: colors.text }]}>
                      {statusLabel}
                    </Text>
                    {mode === 'image_gen' || mode === 'video_gen' ? (
                      <Text
                        style={[
                          styles.thinkingText,
                          { color: colors.muted, fontSize: 12 },
                        ]}
                      >
                        Tip: Generated media is saved directly to your chat
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* STAGED MEDIA BAR */}
          {stagedImage || stagedVideo ? (
            <View
              style={[
                styles.stagedBar,
                {
                  backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
                  borderTopColor: colors.line,
                },
              ]}
            >
              {stagedImage ? (
                <Image
                  source={{ uri: stagedImage.uri }}
                  style={styles.stagedThumb}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.stagedVideoIcon,
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <VideoIcon size={18} color={colors.accentText} />
                </View>
              )}

              <Text
                style={[styles.stagedLabel, { color: colors.text }]}
                numberOfLines={1}
              >
                {stagedImage
                  ? 'Image attached for Texalo AI'
                  : stagedVideo?.fileName || 'Video attached for Texalo AI'}
              </Text>

              <Pressable
                onPress={() => {
                  setStagedImage(null);
                  setStagedVideo(null);
                }}
                style={[
                  styles.stagedClose,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <X size={15} color={colors.text} />
              </Pressable>
            </View>
          ) : null}

          {/* COMPOSER */}
          <View
            style={[
              styles.composer,
              {
                backgroundColor: isGlassTheme ? glass.barBg : colors.surface,
                borderTopColor: isGlassTheme ? glass.border : colors.line,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                void handlePickImage();
              }}
              disabled={sending}
              style={[
                styles.mediaAttachBtn,
                { backgroundColor: colors.accentSoft },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Attach image for Texalo AI"
            >
              <ImageIcon size={19} color={colors.accentText} />
            </Pressable>

            <Pressable
              onPress={() => {
                void handlePickVideo();
              }}
              disabled={sending}
              style={[
                styles.mediaAttachBtn,
                { backgroundColor: colors.accentSoft },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Attach video for Texalo AI"
            >
              <VideoIcon size={19} color={colors.accentText} />
            </Pressable>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.accentSoft,
                  color: colors.text,
                },
              ]}
              placeholder={
                mode === 'write_message'
                  ? 'Describe the message to write...'
                  : mode === 'study'
                    ? 'Ask a math or study question...'
                    : mode === 'image_gen'
                      ? `Image prompt (${selectedImageModelMeta.name})...`
                      : mode === 'video_gen'
                        ? `Video prompt (${selectedVideoModelMeta.name})...`
                        : mode === 'video_edit'
                          ? 'Attach a video and describe edits...'
                          : 'Ask Texalo AI anything...'
              }
              placeholderTextColor={colors.muted}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={4000}
              editable={!sending}
            />

            <Pressable
              onPress={() => {
                void handleSend();
              }}
              disabled={!canSend}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: canSend ? 1 : 0.5,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Send to Texalo AI"
            >
              {sending ? (
                <ActivityIndicator size="small" color={colors.onAccent} />
              ) : (
                <Send size={19} color={colors.onAccent} strokeWidth={2.2} />
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>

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
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: 12,
    marginTop: 2,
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
    fontWeight: '500',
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
    fontWeight: '800',
  },
  heroSub: {
    fontSize: 14.5,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 18,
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
    fontWeight: '600',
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
  },
  noteCaption: {
    fontSize: 12,
    fontStyle: 'italic',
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
    fontWeight: '700',
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thinkingText: {
    fontSize: 13.5,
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
    fontWeight: '600',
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
    fontWeight: '700',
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
    fontWeight: '700',
  },
  modelPillSub: {
    fontSize: 11,
    fontWeight: '500',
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
    fontWeight: '800',
  },
  modelsSeeAll: {
    fontSize: 13,
    fontWeight: '700',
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
    fontWeight: '700',
  },
  modelCardMeta: {
    fontSize: 11.5,
    fontWeight: '500',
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
    fontWeight: '700',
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
    fontWeight: '800',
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
    fontWeight: '700',
    flexShrink: 1,
  },
  providerChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  providerChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  modalModelId: {
    fontSize: 12,
    marginTop: 3,
  },
  selectedTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  selectedTagText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});
