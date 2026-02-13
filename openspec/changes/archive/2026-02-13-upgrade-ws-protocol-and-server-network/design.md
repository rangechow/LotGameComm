## Context

当前 `ws-codec.ts` 使用 9 字节 header（magic 2B + version 1B + msgType 2B + bodyLen 4B），无法支持请求/响应关联和消息方向标识。`NetworkModule` 仅有客户端 WebSocket 连接能力，服务端需要自建传输层。protocol-registry 中 req/resp 使用独立的 msgType 值（如 `CLICK_COORDINATE_REQ=0x0001`, `CLICK_COORDINATE_RESP=0x0002`），这个模式在新设计中保持不变，只是字段名和宽度变化。

## Goals / Non-Goals

**Goals:**
- 升级帧格式支持 msgId（请求/响应关联）和 flag（消息方向标识）
- 将 msgType(16bit) 扩展为 msgCmd(32bit)
- 在 NetworkModule 层实现 Promise-based request/response 模式
- 新增服务端传输层和应用层，复用同一套 codec
- 提取统一的 ITransport 接口

**Non-Goals:**
- 不考虑旧版本兼容性，直接替换
- 不实现消息压缩或加密（flag 位域预留但不实现）
- 不改变 protobuf 消息定义（.proto 文件不变）
- 不在本次变更中修改下游项目（NetDemo、easy_server 各自独立变更）

## Decisions

### D1: 帧 Header 布局

```
| magic(2B) | version(1B) | flag(1B) | msgCmd(4B) | msgId(4B) | bodyLen(4B) | body(NB) |
总 header = 16 bytes, version = 2
```

**Rationale**: 16 字节对齐，便于解析。flag 放在 version 之后，msgCmd 和 msgId 紧邻便于一次 DataView 读取。

### D2: flag 位域定义

```
bit 0-1: MsgKind (0=Request, 1=Response, 2=Push, 3=reserved)
bit 2-7: 保留（置 0）
```

**Rationale**: 2 bit 足够表示三种消息方向。保留位为未来扩展（压缩、加密等）预留空间。

### D3: req/resp 独立 msgCmd

Request 和 Response 各自拥有独立的 msgCmd 值，不共享。现有的 `WsMsgType` 命名规范（`XXX_REQ`, `XXX_RESP`）改为 `WsMsgCmd`，值从 16 位扩展到 32 位但数值不变。

**Rationale**: 独立 cmd 简化路由查找——收到消息后直接用 msgCmd 定位处理器，无需额外判断方向。32 位空间足够大，不需要节省。

### D4: msgId 生成与关联策略

- 客户端发送 Request 时分配自增 msgId（uint32，溢出回绕）
- Response 的 msgId 回填对应 Request 的 msgId
- Push 消息的 msgId 为 0
- `NetworkModule.request()` 内部维护 `Map<number, PendingRequest>`，收到 Response 时按 msgId 查找并 resolve

**Rationale**: uint32 自增简单高效，单连接内不会冲突。溢出回绕在实际场景中不会产生问题（需要发送 42 亿条消息才会回绕）。

### D5: 服务端传输层架构

```
network/src/
  transport/
    transport-interface.ts          # ITransport, IServerTransport
    websocket-transport.ts          # 客户端（改造：实现 ITransport）
    websocket-server-transport.ts   # 新增：服务端，依赖 Node.js ws 库
  application/
    network-module.ts               # 客户端（改造：增加 request()）
    network-server-module.ts        # 新增：服务端应用层
```

**Rationale**: 客户端和服务端共享 ITransport 接口和 codec，通过不同的入口点隔离平台依赖。服务端 transport 使用 `ws` 库（Node.js 生态成熟稳定）。

### D6: 包入口点隔离

`@rangechow/network` 提供两个入口：
- 默认入口（`index.ts`）：导出客户端 + 公共类型
- 服务端入口（`server.ts`）：导出服务端类型，`import { NetworkServerModule } from '@rangechow/network/server'`

**Rationale**: 避免浏览器环境引入 Node.js 依赖。使用 package.json exports 字段实现条件导出。

## Risks / Trade-offs

- **[Breaking change 范围大]** → 一次性替换所有帧解析代码，通过 openspec 在各项目独立管理适配变更
- **[ws 库依赖]** → 仅在 server 入口引入，客户端代码零影响
- **[msgId 溢出]** → uint32 回绕，在实际使用中不构成问题，无需额外处理
