/**
 * 主人手机号策略（与 mvp-doc 阶段四任务一、§3.1 对齐）
 *
 * - **唯一性**：MVP 采用「全库强制唯一」：新建与修改时，规范化后的手机号不得与其他主人档案重复（数据库层未加 UNIQUE，由应用层校验，与阶段一实现一致）。
 * - **规范化**：保存与查重前对输入做 `trim()`，与检索侧用户输入经 trim 后参与 ILIKE 的行为一致（避免仅首尾空格导致重复建档）。
 */
export const OWNER_PHONE_ENFORCE_UNIQUE = true as const;

export function normalizeOwnerPhone(raw: string): string {
  return raw.trim();
}
