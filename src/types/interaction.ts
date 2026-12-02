export interface ApiResult<T = unknown> {
  code: number;
  data: T;
  msg: string;
}

export interface InteractionSettings {
  commentsEnabled: boolean;
  likesEnabled: boolean;
  commentAudit: boolean;
}

export interface Comment {
  id: number;
  postId: number;
  userId: number;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
  username?: string;
  avatar?: string;
  parentId?: number | null;
  replyToUsername?: string | null;
}

export interface CommentListResponse {
  list: Comment[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminComment extends Comment {
  postTitle: string;
  postSlug: string;
}

export interface AdminCommentListResponse {
  list: AdminComment[];
  total: number;
  page: number;
  limit: number;
}

export interface LikeStatus {
  count: number;
  liked: boolean;
}

// ---------- 留言墙 ----------

export type MessageWallStyle = 'danmaku' | 'flipcard' | 'timetunnel';

export interface MessageWallSettings {
  enabled: boolean;
  allowAnonymous: boolean;
  auditEnabled: boolean;
  defaultStyle: MessageWallStyle;
  // 弹幕展示参数
  danmakuRepeatSec?: number;      // 同一条留言两次上屏的最小冷却间隔（秒）
  danmakuTrackCount?: number;     // 弹幕轨道数
  danmakuSpeedMin?: number;       // 每条轨道最短飞行时长（秒）
  danmakuSpeedMax?: number;       // 每条轨道最长飞行时长（秒）
  danmakuIntervalMin?: number;    // 每条轨道最短推送间隔（秒）
  danmakuIntervalMax?: number;    // 每条轨道最长推送间隔（秒）
}

export interface Message {
  id: number;
  content: string;
  nickname?: string | null;
  userId: number | null;
  username?: string | null;
  avatar?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface MessageListResponse {
  list: Message[];
  total: number;
  page: number;
  limit: number;
}

// ---------- 评论邮件通知 ----------

export interface CommentNotifySettings {
  enabled: boolean;
  notifyEmail: string;
  dailyLimit: number;
  reserveForRegister: number;
  notifyAdminOnNew: boolean;
  notifyAdminReply: boolean;
  notifyUserReply: boolean;
}
