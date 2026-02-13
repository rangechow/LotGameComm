## Why

客户端可能同时发送多条请求，当前协议帧没有 msgId 字段，无法将回包关联到对应的请求。同时现有的 `msgType`(16 位) 语义模糊——既表示"消息类型"又隐含了命令含义，且缺少请求/响应/推送的方向标识。此外 network 模块仅有客户端能力，服务端无法复用，需要扩展服务端监听和多连接管理功能。

## What Changes

- **BREAKING** ws-codec 帧格式从 9 字节 header 升级为 16 字节：新增 `flag`(1B)、`msgCmd`(4B 替代原 msgType 2B)、`msgId`(4B)
- **BREAKING** 原 `msgType` 重命名为 `msgCmd`，扩展为 uint32；req 和 resp 保持独立 cmd 值
- **BREAKING** `WsFrame` 接口变更：增加 `flag`、`msgCmd`、`msgId` 字段，移除 `msgType`
- 新增 `flag` 位域：bit0-1 表示 msgKind（Request=0x00, Response=0x01, Push=0x02）
- 新增 `msgId` 字段：发送端自增 ID，Response 回填对应 Request 的 msgId，Push 为 0
- NetworkModule 新增 `request()` 方法：发送请求并返回 Promise，通过 msgId 关联回包
- 新增 `WebSocketServerTransport`：监听端口、管理多客户端连接
- 新增 `NetworkServerModule`：服务端应用层封装，提供 listen/sendTo/broadcast 等 API
- 提取 `ITransport` 接口，统一客户端和服务端传输层抽象
- 无需兼容旧版本，直接替换协议

## Capabilities

### New Capabilities
- `ws-frame-v2`: 新帧格式定义——16 字节 header，含 flag/msgCmd/msgId 字段，以及 MsgKind 枚举
- `request-response-correlation`: NetworkModule 的 request/response 关联机制——msgId 自增、Promise 管理、超时处理
- `server-transport`: 服务端 WebSocket 传输层——监听端口、多连接管理、连接生命周期
- `network-server-module`: 服务端网络应用层——封装 codec + 传输、提供 sendTo/broadcast/onRequest API
- `transport-interface`: 统一传输层抽象接口——ITransport/IServerTransport，隔离客户端与服务端平台差异

### Modified Capabilities
- `game-protocol-codec`: GameProtocolCodec 需适配新帧格式（msgCmd/msgId/flag），serialize/deserialize 需处理新字段
- `network-module`: NetworkModule 新增 request() 方法，sendMessage/sendBytes 需传递 msgCmd/msgId/flag

## Impact

- **packages/game-protocol**: ws-codec.ts 帧格式重写，msg-types.ts 常量名从 WsMsgType 改为 WsMsgCmd，GameProtocolCodec 适配新帧字段，message-sender/receiver 适配
- **packages/network**: NetworkModule 增加 request/response 关联逻辑，新增 server transport 和 server module，新增 ITransport 接口
- **packages/protocol**: IProtocolCodec 接口可能需要扩展以支持新帧字段（msgCmd/msgId/flag）
- **下游项目**: NetDemo 客户端和 easy_server 服务端需要适配新协议格式（各自独立 change 管理）
- **依赖**: 服务端 transport 新增 `ws` (Node.js WebSocket 库) 依赖
