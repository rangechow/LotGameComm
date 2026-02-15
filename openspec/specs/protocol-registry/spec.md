# protocol-registry Specification

## Purpose

管理 protobuf 消息定义与 WsMsgCmd ID 的运行时绑定关系，支持自动扫描和按需分配。

## Requirements

### Requirement: initializeProtocolRegistry 加载绑定

`initializeProtocolRegistry(config)` SHALL 接受 `protoPath` 或 `protoDefinition` 加载 protobuf 定义，从 `WsMsgCmd` 对象读取已有绑定，并为未绑定的消息自动分配 msgCmd。

### Requirement: autoMsgCmdStart derives from WsMsgCmd

`initializeProtocolRegistry` SHALL default `autoMsgCmdStart` to `max(WsMsgCmd values) + 1` instead of a hardcoded value.

#### Scenario: Default autoMsgCmdStart
- **WHEN** `initializeProtocolRegistry({ protoDefinition: ... })` is called without `autoMsgCmdStart`
- **THEN** unbound messages SHALL be assigned msgCmd values starting from `max(WsMsgCmd values) + 1`

#### Scenario: Explicit autoMsgCmdStart
- **WHEN** `initializeProtocolRegistry({ autoMsgCmdStart: 0x02000000, protoDefinition: ... })` is called
- **THEN** unbound messages SHALL be assigned msgCmd values starting from `0x02000000`

### Requirement: 双向查找

- `getMessageName(msgCmd)` SHALL 返回对应的消息名，未找到返回 `undefined`
- `getMsgCmd(messageName)` SHALL 返回对应的 msgCmd，未找到返回 `undefined`
- `getBinding(name)` SHALL 返回完整的 MessageBinding，包含 messageName, msgCmd, messageType, packageName
- `getBindingByMsgCmd(cmd)` SHALL 通过 msgCmd 查找 MessageBinding

### Requirement: msgCmdToMessageName import

`protocol-registry.ts` SHALL import `msgCmdToMessageName` from `msg-cmd-map.ts` for use as an auxiliary lookup source.
