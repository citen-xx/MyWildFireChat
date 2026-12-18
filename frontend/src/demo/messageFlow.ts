export type FlowScenario = 'local' | 'remote' | 'devices' | 'offline';
export type FlowNode = 'sender' | 'server-a' | 'mysql' | 'redis' | 'mq' | 'server-b' | 'desktop' | 'mobile';

export interface FlowStep {
  title: string;
  protocol: string;
  description: string;
  nodes: FlowNode[];
  persisted?: boolean;
  senderConfirmed?: boolean;
  received?: ('desktop' | 'mobile')[];
  acknowledged?: ('desktop' | 'mobile')[];
}

export const flowScenarios: { id: FlowScenario; title: string; description: string }[] = [
  { id: 'remote', title: '跨节点 MQ', description: '爱丽丝连接节点 A，鲍勃连接节点 B，观察 RabbitMQ 如何将消息送到目标节点。' },
  { id: 'local', title: '同节点单聊', description: '双方连接同一节点，服务端通过本地连接直接推送消息。' },
  { id: 'devices', title: '多设备登录', description: '鲍勃的电脑与手机同时在线，每台设备都有独立路由、投递和确认。' },
  { id: 'offline', title: '离线恢复', description: '鲍勃暂时离线，已知会话中的消息在重连后按序列增量补拉。' },
];

const sendSteps: FlowStep[] = [
  {
    title: '客户端发出消息', protocol: 'SEND_MESSAGE', nodes: ['sender', 'server-a'],
    description: '爱丽丝通过 WebSocket 发出文本和 clientMessageId。服务端从已鉴权的会话获取发送者身份。',
  },
  {
    title: '分配会话序列号', protocol: 'Redis · INCR', nodes: ['server-a', 'redis'],
    description: 'Redis 为会话分配递增 sequence，支持后续顺序展示与增量同步。',
  },
  {
    title: '持久化业务消息', protocol: 'MySQL · INSERT', nodes: ['server-a', 'mysql'], persisted: true,
    description: '消息写入 MySQL，生成 messageId。数据库唯一约束防止同一客户端请求重复写入。MySQL 保存消息事实。',
  },
  {
    title: '回复发送结果', protocol: 'SEND_RESULT', nodes: ['server-a', 'sender'], senderConfirmed: true,
    description: '爱丽丝看到“已发送”，表示消息已被服务端持久化。接收设备的确认会在之后独立处理。',
  },
];

const routeStep: FlowStep = {
  title: '定位接收方设备', protocol: 'Redis · Route', nodes: ['server-a', 'redis'],
  description: '按 userId 查询在线设备，得到各设备的 serverId、deviceId 与 connectionId，选择本地或远程投递路径。',
};

const relaySteps: FlowStep[] = [
  {
    title: '发布跨节点事件', protocol: 'RabbitMQ · Direct Exchange', nodes: ['server-a', 'mq'],
    description: '节点 A 向 im.message.relay 发布转发事件，以目标 serverId 为 routing key。MQ 负责跨节点实时传输。',
  },
  {
    title: '目标节点消费', protocol: 'RabbitMQ · Target Queue', nodes: ['mq', 'server-b'],
    description: '节点 B 消费自己的队列，校验目标设备路由并进行事件去重，然后定位本地连接。',
  },
];

export function buildFlowSteps(scenario: FlowScenario): FlowStep[] {
  if (scenario === 'offline') {
    return [...sendSteps, {
      title: '接收方暂无在线路由', protocol: 'Redis · Route', nodes: ['server-a', 'redis'],
      description: '鲍勃离线，当前不向设备实时推送。消息已经保存在 MySQL 中，等待设备恢复连接后同步。',
    }, {
      title: '设备恢复连接', protocol: 'CONNECT → CONNECT_ACK', nodes: ['desktop', 'server-b', 'redis'],
      description: '鲍勃在原设备重新连接，服务端建立设备会话并登记在线路由。',
    }, {
      title: '按游标请求缺失消息', protocol: 'SYNC_REQUEST', nodes: ['desktop', 'server-b', 'mysql'],
      description: '客户端对已知会话提交 lastSequence，服务端从 MySQL 读取大于该游标的消息，按 sequence 分页返回。',
    }, {
      title: '恢复消息记录', protocol: 'SYNC_RESPONSE → SYNC_COMPLETE', nodes: ['server-b', 'desktop'], received: ['desktop'],
      description: '客户端合并、去重并更新连续游标。同步恢复历史缺口，实时投递 ACK 跟踪设备是否处理 Push。',
    }];
  }

  const steps: FlowStep[] = [...sendSteps, routeStep];
  if (scenario === 'devices') {
    steps.push({
      title: '向电脑本地投递', protocol: 'PUSH_MESSAGE · desktop', nodes: ['server-a', 'redis', 'desktop'], received: ['desktop'],
      description: '电脑连接节点 A。服务端先登记此设备的 Pending ACK，再通过本地连接推送；手机仍有独立的投递路径。',
    });
  }
  if (scenario !== 'local') steps.push(...relaySteps);

  const device = scenario === 'devices' ? 'mobile' : 'desktop';
  const server = scenario === 'local' ? 'server-a' : 'server-b';
  steps.push({
    title: scenario === 'devices' ? '向手机在线投递' : '向接收设备投递',
    protocol: `PUSH_MESSAGE · ${device}`, nodes: [server, 'redis', device], received: [device],
    description: '接收节点先登记设备级 Pending ACK，再通过 WebSocket 推送。客户端按 messageId 去重，显示一份消息。',
  });
  if (scenario === 'devices') {
    steps.push({
      title: '电脑独立确认', protocol: 'MESSAGE_ACK · desktop', nodes: ['desktop', 'server-a', 'redis'], acknowledged: ['desktop'],
      description: '电脑确认后，仅清理电脑这次投递的 Pending ACK。手机的待确认状态继续保留。',
    });
  }
  steps.push({
    title: scenario === 'devices' ? '手机独立确认' : '设备确认接收',
    protocol: `MESSAGE_ACK · ${device}`, nodes: [device, server, 'redis'], acknowledged: [device],
    description: '设备处理消息后发送 ACK，接收节点清理对应 Pending ACK。若确认超时，服务端会有限重试，客户端继续去重。',
  });
  return steps;
}
