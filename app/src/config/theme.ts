/**
 * 主题色：俏皮童趣风（Playful · 柔光渐变系）
 * 设计原则：
 *  - 明亮柔光渐变背景（奶油黄 -> 粉紫），告别暗色夜空
 *  - 卡片纯白实心 + 紫色柔光彩色阴影，软糯悬浮感
 *  - 大圆角（card 28 / sheet 36 / pill 999），童趣圆润
 *  - 跳跃点缀色（薄荷/天蓝/桃粉/柠檬/珊瑚）用于分类标签与状态
 *  - 文字深紫棕系，保证亮背景上对比度达标
 *  - 强调色（阳光橙）克制使用，只用于真正需要聚焦的元素
 */
export const theme = {
  colors: {
    primary: '#9B5DE5',       // 莓果紫（主色）
    primaryLight: '#C77DFF',  // 薰衣草（主色亮）
    accent: '#FFB347',        // 阳光橙（强调，克制使用）
    accentSoft: 'rgba(255,179,71,0.18)', // 阳光橙半透明（标签底色）
    background: '#FFF8E7',    // 奶油黄（渐变起点）
    backgroundEnd: '#FFE3F0', // 粉紫（渐变终点）
    backgroundSoft: '#FFFFFF',// 纯白（导航栏/浮层底）
    /** 卡片纯白底色（叠在渐变上更突出） */
    card: '#FFFFFF',
    cardSolid: '#FFFFFF',     // 不透明卡片（与 card 一致，亮色主题下无差别）
    cardBorder: 'rgba(155,93,229,0.12)', // 极浅紫边框
    /** 文字：深紫棕系，保证亮背景对比度 */
    text: '#3D2C5C',          // 主文字（深紫棕）
    textSecondary: '#7A6B8F', // 次文字（中灰紫）
    textMuted: '#A99BC2',     // 弱文字（浅灰紫）
    border: 'rgba(155,93,229,0.12)',
    /** 跳跃点缀色（分类标签 / 状态） */
    mint: '#06D6A0',          // 薄荷（成功 / 动物类）
    blue: '#4CC9F0',          // 天蓝（冒险类）
    peach: '#FF8FAB',         // 桃粉（奇幻类）
    lemon: '#FFD23F',         // 柠檬（生活类）
    success: '#06D6A0',
    danger: '#F72585',        // 珊瑚（危险 / 删除）
    star: '#FFD23F',
  },
  /** 渐变色组（供 LinearGradient 使用） */
  gradients: {
    /** 页面背景：奶油黄 -> 粉紫（柔光晨曦感） */
    background: ['#FFF8E7', '#FFE3F0'] as [string, string],
    /** 主按钮：莓果紫 -> 薰衣草 */
    primary: ['#9B5DE5', '#C77DFF'] as [string, string],
    /** 强调/次按钮：阳光橙 -> 桃粉 */
    accent: ['#FFB347', '#FF8FAB'] as [string, string],
    /** 首页卡片图标光晕：紫橙撞色 */
    cardGlow: ['#C77DFF', '#FFB347'] as [string, string],
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  radius: {
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    /** 胶囊形（按钮、标签） */
    pill: 999,
    /** 大卡片 */
    card: 28,
    /** 底部弹窗 */
    sheet: 36,
  },
  /** 阴影（彩色柔光投影，营造悬浮童趣感） */
  shadows: {
    card: {
      shadowColor: '#9B5DE5',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18,
      shadowRadius: 16,
      elevation: 5,
    },
    button: {
      shadowColor: '#9B5DE5',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.30,
      shadowRadius: 12,
      elevation: 6,
    },
    soft: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
  },
  fontSize: {
    xs: 13,
    sm: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 32,
    title: 40,
  },
};

export type Theme = typeof theme;

/**
 * 分类主题色映射：供"宝贝可能喜欢"等区块按分类配色（标题装饰色/小圆点等）。
 * 与 StoryCard 的 CATEGORY_VARIANT 同步，保持视觉一致。
 */
export const CATEGORY_COLOR: Record<string, string> = {
  动物: theme.colors.mint,
  冒险: theme.colors.blue,
  奇幻: theme.colors.peach,
  生活: theme.colors.lemon,
  科普: theme.colors.primary,
};
