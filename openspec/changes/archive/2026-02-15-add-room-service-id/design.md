## Context

game-shared 的 `ServiceId` 常量定义了服务 ID 映射，用于 uint32 命令字的 SS 段编码。当前仅有 SYSTEM(0x00) 和 LOBBY(0x01)。

新增 Room 服务需要 SS=0x02 的编码空间。

## Goals / Non-Goals

**Goals:**
- 在 ServiceId 中注册 ROOM = 0x02

**Non-Goals:**
- 不修改已有的 SYSTEM 和 LOBBY 值
- 不修改 cmd 布局或编解码逻辑

## Decisions

### Decision 1: ROOM ServiceId 值

**选择**：`ROOM: 0x02`，紧接 LOBBY(0x01) 之后。

**理由**：保持 ServiceId 值的连续性和一致性。

## Risks / Trade-offs

无。纯粹的常量新增，不影响任何现有功能。
