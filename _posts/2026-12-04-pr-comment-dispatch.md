---
title: "一个 PR 评论命令是如何被使用的"
topic: 工程实践
summary: 以 vLLM Ascend 社区的 slash_command_dispatch.yml 为例，沿着 GitHub Webhook、Actions Runner 上下文与 peter-evans/slash-command-dispatch 源码，梳理 PR 评论命令的完整触发与派发链路。
---

## 概览

本文主要讲解 PR评论区 触发命令，这个命令如何被使用的

## slash_command_dispatch.yml

一个命令评论后，能够被识别，依赖于 GitHub 的 [webhook event](https://docs.github.com/en/webhooks/webhook-events-and-payloads)。webhook 是 GitHub 的一种通知机制，顾名思义，网页钩子，当网页端发生某些 event 的时候，做一些动作。

vllm ascend 在社区 `slash_command_dispatch.yml` 里面监听了 [issue_comment](https://docs.github.com/en/webhooks/webhook-events-and-payloads#issue_comment) 这个 webhook event，以及对应的 `created` action_type。

```yaml
name: Slash Command Dispatch

on:
  issue_comment:
    types: [created]
```

当社区的PR下面的评论被创建的时候，触发的就就是 slash_command_dispatch.yml 这条流水线。Slash Command Dispatch就是这条流程线的名称。

![image-20261201183905123](../assets/pr-comment-dispatch/image-20261201183905123.png)

Slash Command Dispatch里面的job，只有一个slashCommandDispatch这一个job。github的流水线概念用一句话形容就是：workflow，是在一些特定event下触发，在runner上执行job的东西，其中action是可以复用的操作。回到slashCommandDispatch 这个job

```yaml
  slashCommandDispatch:
    if: (github.event.issue.pull_request != null || startsWith(github.event.comment.body, '/wait-feedback')) && github.event.comment.user.type == 'User'
    runs-on: linux-amd64-cpu-1-hk
```

if，如大多数的语言一样，定义了这个job触发的条件。如果webhook配置的是url，那么获取到的playload如下示例：

```json
POST /github/webhook HTTP/1.1
Host: ci.example.com
Content-Type: application/json
X-GitHub-Event: issue_comment

{
  "action": "created",
  "issue": {
    "number": 123,
    "pull_request": {
      "url": "https://api.github.com/repos/example/demo/pulls/123"
    }
  },
  "comment": {
    "body": "/run",
    "user": {
      "login": "alice",
      "type": "User"
    }
  }
}
```

但是 action 是 GitHub 页面自己的，GitHub 相应地也提供了变量去获取，即 `github.event`，获取到的就是 payload，支持的 payload 也可以在 [issue_comment Webhook 文档](https://docs.github.com/en/webhooks/webhook-events-and-payloads#issue_comment) 里面看到。

```
github.event.issue.pull_request != null
```

评论发送在issue或PR下面的都有这个字段，pull_request 本身为object对象，在PR下面触发的时候，不为null

![image-20261204162418933](../assets/pr-comment-dispatch/image-20261204162418933.png)

comment 同样也是一个object，对应的字段如下：

```json
{
  "id": 1,
  "node_id": "MDEyOklzc3VlQ29tbWVudDE=",
  "url": "https://api.github.com/repos/octocat/Hello-World/issues/comments/1",
  "html_url": "https://github.com/octocat/Hello-World/issues/1347#issuecomment-1",
  "body": "Me too",
  "user": {
    "login": "octocat",
    "id": 1,
    "node_id": "MDQ6VXNlcjE=",
    "avatar_url": "https://github.com/images/error/octocat_happy.gif",
    "gravatar_id": "",
    "url": "https://api.github.com/users/octocat",
    "html_url": "https://github.com/octocat",
    "followers_url": "https://api.github.com/users/octocat/followers",
    "following_url": "https://api.github.com/users/octocat/following{/other_user}",
    "gists_url": "https://api.github.com/users/octocat/gists{/gist_id}",
    "starred_url": "https://api.github.com/users/octocat/starred{/owner}{/repo}",
    "subscriptions_url": "https://api.github.com/users/octocat/subscriptions",
    "organizations_url": "https://api.github.com/users/octocat/orgs",
    "repos_url": "https://api.github.com/users/octocat/repos",
    "events_url": "https://api.github.com/users/octocat/events{/privacy}",
    "received_events_url": "https://api.github.com/users/octocat/received_events",
    "type": "User",
    "site_admin": false
  },
  "created_at": "2011-04-14T16:00:49Z",
  "updated_at": "2011-04-14T16:00:49Z",
  "issue_url": "https://api.github.com/repos/octocat/Hello-World/issues/1347",
  "author_association": "COLLABORATOR",
  "pin": null,
  "minimized": null
}
```

含义：评论开始是 '/wait-feedback' 并且评论的人是 ‘User’。至此，触发条件就很明了了。

在slashCommandDispatch job里面，只有一个step：Slash Command Dispatch。step也就是执行job的步骤，要不就是run直接执行，要不就是 uses，使用可以复用的action。有点像直接写执行代码，和使用函数调用的区别，所以也就很好理解，with就是传参数，梦回cs61a。slash_command_dispatch.yml这边是使用了别人定义好的actions。

![image-20261204165355199](../assets/pr-comment-dispatch/image-20261204165355199.png)

### peter-evans/slash-command-dispatch

#### 声明

把action当成函数调用，那么第一步，最应该做的就是看一下函数声明，对于action来说，就是查看action.yml文件

![image-20261204171503835](../assets/pr-comment-dispatch/image-20261204171503835.png)

+ inputs 就是输入
+ output 就是输出
+ runs 就是函数体
+ branding 是Marketplace找Action看到的图标和颜色

![image-20261204171859771](../assets/pr-comment-dispatch/image-20261204171859771.png)

在这个里面比较关键的几个参数：

+ event-type-suffix：用来形成对应的事件

+ dispatch-type：[repository、workflow]

  如果是repository，根据event-type-suffix生成对应的事件，workflow，拼凑对应的workflow文件名，直接触发

#### 执行

入口就在 [main.ts](https://github.com/peter-evans/slash-command-dispatch/blob/v5/src/main.ts) 的里面，定义了一个异步函数 `async function run(): Promise<void>`，然后直接调用。下面逐行解析代码。

```mermaid

flowchart TD
    A(["run()"]) --> B["检查事件数据、活动类型和输入配置"]
    B -->|活动类型不支持| R(["提前返回"])
    B -->|缺少必要字段或配置无效| X
    B -->|通过| C["解析评论首行，筛选匹配配置"]
    C -->|格式不符或无匹配| R
    C -->|有匹配| D["按需添加 👀，查询并校验权限"]
    D -->|无符合权限的配置| R
    D -->|通过| E["组装载荷，按需补充 PR 详情"]
    E --> F["逐条派发匹配配置，每次等待完成"]
    F --> G(["按需添加 🚀，结束"])
    F -.->|派发等操作抛出异常| X["catch：已知校验错误输出警告<br/>其他错误标记失败"]

    classDef endpoint fill:#e2e8f0,stroke:#64748b,color:#0f172a
    classDef process fill:#eff6ff,stroke:#60a5fa,color:#172554
    classDef dispatch fill:#ecfdf5,stroke:#34a781,color:#064e3b
    classDef error fill:#fff1f2,stroke:#e88997,color:#881337
    class A,R endpoint
    class B,C,D process
    class E,F,G dispatch
    class X error
```

代码逐层解析，整个run函数结构，第一部分就是用异常处理包裹整个代码

```ts
try {
    
} catch (error) {
    core.debug(inspect(error))
    const message: string = utils.getErrorMessage(error)
    // Handle validation errors from workflow dispatch
    if (
      message.startsWith('Unexpected inputs provided') ||
      (message.startsWith('Required input') &&
        message.endsWith('not provided')) ||
      message.startsWith('No ref found for:') ||
      message == `Workflow does not have 'workflow_dispatch' trigger`
    ) {
      core.setOutput('error-message', message)
      core.warning(message)
    } else {
      core.setFailed(message)
    }
  }
```

@actions/core 是官方提供给Action开发者一个javaScript工具包，主要用来向action写日志，属于 GitHub Actions Toolkit。@actions/github 也是，后面我们会看到。

| 调用                                       | 作用                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| `core.debug(inspect(error))`               | 把异常详情写入调试日志，开启步骤调试后可见。                 |
| `core.setOutput('error-message', message)` | 给**当前步骤**设置一个名为 `error-message` 的输出，值是 `message`，供后续步骤读取。 |
| `core.warning(message)`                    | 在 Actions 日志里显示警告。这个分支会同时**设置输出、记录警告**。 |
| `core.setFailed(message)`                  | 记录错误，并将当前 action 步骤标记为失败。                   |

在读取参数前有两个参数校验，分别是上下文和action校验，这边主要是github.context

```ts
    if (
      !github.context.payload.action ||
      !github.context.payload.issue ||
      !github.context.payload.comment
    ) {
      throw new Error('Required context properties are missing.')
    }

    // Only handle 'created' and 'edited' event types
    if (!['created', 'edited'].includes(github.context.payload.action)) {
      core.warning(
        `Event type '${github.context.payload.action}' not supported.`
      )
      return
    }
```

前面在 yaml 里面用的 payload 是 `github.event`，为什么在这里使用的是 `github.context.payload`？`github.context.payload` 来源于 `@actions/github`，看看 [context.ts 源码](https://github.com/actions/toolkit/blob/main/packages/github/src/context.ts) 中 context 是怎么被构造的，就一目了然了。

![image-20261204191642476](../assets/pr-comment-dispatch/image-20261204191642476.png)

```ts
    if (process.env.GITHUB_EVENT_PATH) {
      if (existsSync(process.env.GITHUB_EVENT_PATH)) {
        this.payload = JSON.parse(
          readFileSync(process.env.GITHUB_EVENT_PATH, {encoding: 'utf8'})
        )
      } else {
        const path = process.env.GITHUB_EVENT_PATH
        process.stdout.write(`GITHUB_EVENT_PATH ${path} does not exist${EOL}`)
      }
    }
```

它是读取 process.env.GITHUB_EVENT_PATH json文件解析来的。新的问题来了，GITHUB_EVENT_PATH怎么来的，下面有什么？

先说 `GITHUB_EVENT_PATH` 里面的东西是什么？可以参考 [ExecutionContext.cs#L1322](https://github.com/actions/runner/blob/main/src/Runner.Worker/ExecutionContext.cs#L1322)：

![image-20261204192151542](../assets/pr-comment-dispatch/image-20261204192151542.png)

就是这个函数负责把 `github.event` 的 payload 写入到 json 文件中。上面图片里可以看到设置了 `event_path` 以及对应值，而这两个函数就把 `event_path` 转换成了环境变量（见 [GitHubContext.cs#L52](https://github.com/actions/runner/blob/main/src/Runner.Worker/GitHubContext.cs#L52)）：

![image-20261204192628452](../assets/pr-comment-dispatch/image-20261204192628452.png)

这样可以理清了，github.event 等于了 github.context.playload。

跳过各种检验的逻辑，继续往下看。

```yaml
  	const commandTokens = tokeniseCommand(firstLine.slice(1))
    core.debug(`Command tokens: ${inspect(commandTokens)}`)

    // Check if the command is registered for dispatch
    let configMatches = config.filter(function (cmd) {
      return cmd.command == commandTokens[0]
    })
    core.debug(`Config matches on 'command': ${inspect(configMatches)}`)
    if (configMatches.length == 0) {
      core.info(`Command '${commandTokens[0]}' is not registered for dispatch.`)
      return
    }
    
```

这个可以看到我们传过滤的config，如果没有，就会直接返回。

![image-20261204193502757](../assets/pr-comment-dispatch/image-20261204193502757.png)

这边的代码做类型匹配

```yaml
const isPullRequest = 'pull_request' in github.context.payload.issue
    configMatches = configMatches.filter(function (cmd) {
      return (
        cmd.issue_type == 'both' ||
        (cmd.issue_type == 'issue' && !isPullRequest) ||
        (cmd.issue_type == 'pull-request' && isPullRequest)
      )
    })
    core.debug(`Config matches on 'issue_type': ${inspect(configMatches)}`)
    if (configMatches.length == 0) {
      const issueType = isPullRequest ? 'pull request' : 'issue'
      core.info(
        `Command '${commandTokens[0]}' is not configured for the issue type '${issueType}'.`
      )
      return
    }

```

可以看到vllm ascend的slash_command_dispatch.yml里面的条件判断是非常多余的

![image-20261204194329114](../assets/pr-comment-dispatch/image-20261204194329114.png)

只要一个User就可以了

又是一连串的校验

```yaml
    if (github.context.payload.action == 'edited') {
      configMatches = configMatches.filter(function (cmd) {
        return cmd.allow_edits
      })
      core.debug(`Config matches on 'allow_edits': ${inspect(configMatches)}`)
      if (configMatches.length == 0) {
        core.info(
          `Command '${commandTokens[0]}' is not configured to allow edits.`
        )
        return
      }
    }
```

如果action type是edited，还需要config里面配置才行，config里面支持的配置和默认配置如下：

![image-20261204195104415](../assets/pr-comment-dispatch/image-20261204195104415.png)

![image-20261204195151052](../assets/pr-comment-dispatch/image-20261204195151052.png)



准备开始调用github api 客户端，也就是网页上看到小眼睛的原因，因为inputs.reactions 默认为true原因，可惜是写死的。

```ts
// Create github clients
    const githubHelper = new GitHubHelper(inputs.token)
    const githubHelperReaction = new GitHubHelper(inputs.reactionToken)

    // At this point we know the command is registered
    // Add the "eyes" reaction to the comment
    if (inputs.reactions)
      await githubHelperReaction.tryAddReaction(
        github.context.repo,
        commentId,
        'eyes'
      )
```

后面又是鉴权permission，再然后，就是主要的分发的逻辑了

先准备clientPayload

```ts
    const clientPayload: ClientPayload = {
      github: github.context
    }
    // Truncate the body to keep the size of the payload under the max
    if (
      clientPayload.github.payload.issue &&
      clientPayload.github.payload.issue.body
    ) {
      clientPayload.github.payload.issue.body =
        clientPayload.github.payload.issue.body.slice(0, 1000)
    }

    // Get the pull request context for the dispatch payload
    if (isPullRequest) {
      const pullRequest = await githubHelper.getPull(
        github.context.repo,
        github.context.payload.issue.number
      )
      // Truncate the body to keep the size of the payload under the max
      if (pullRequest.body) {
        pullRequest.body = pullRequest.body.slice(0, 1000)
      }
      clientPayload['pull_request'] = pullRequest
    }
```

Dispatch

```ts
// Dispatch for each matching configuration
    for (const cmd of configMatches) {
      // Generate slash command payload
      clientPayload.slash_command = getSlashCommandPayload(
        commandTokens,
        cmd.static_args
      )
      core.debug(
        `Slash command payload: ${inspect(clientPayload.slash_command)}`
      )
      // Dispatch the command
      await githubHelper.createDispatch(cmd, clientPayload)
    }
```

getSlashCommandPayload在command-helper.ts中，不细看了，看createDispatch的实现

```
  async createDispatch(
    cmd: Command,
    clientPayload: ClientPayload
  ): Promise<void> {
    if (cmd.dispatch_type == 'repository') {
      await this.createRepositoryDispatch(cmd, clientPayload)
    } else {
      await this.createWorkflowDispatch(cmd, clientPayload)
    }
  }

  private async createRepositoryDispatch(
    cmd: Command,
    clientPayload: ClientPayload
  ): Promise<void> {
    const eventType = `${cmd.command}${cmd.event_type_suffix}`
    await this.octokit.rest.repos.createDispatchEvent({
      ...this.parseRepository(cmd.repository),
      event_type: `${cmd.command}${cmd.event_type_suffix}`,
      client_payload: clientPayload
    })
    core.info(
      `Command '${cmd.command}' dispatched to '${cmd.repository}' ` +
        `with event type '${eventType}'.`
    )
  }

async createWorkflowDispatch(
    cmd: Command,
    clientPayload: ClientPayload
  ): Promise<void> {
    const workflowName = `${cmd.command}${cmd.event_type_suffix}`
    const workflow = await this.getWorkflow(cmd.repository, workflowName)
    const slashCommand: SlashCommandPayload = clientPayload.slash_command
    const ref = slashCommand.args.named.ref
      ? slashCommand.args.named.ref
      : await this.getDefaultBranch(cmd.repository)

    // Take max 10 named arguments, excluding 'ref'.
    const inputs = {}
    let count = 0
    for (const key in slashCommand.args.named) {
      if (key != 'ref') {
        inputs[key] = slashCommand.args.named[key]
        count++
      }
      if (count == 10) break
    }

    await this.octokit.request(
      'POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches',
      {
        ...this.parseRepository(cmd.repository),
        workflow_id: workflow,
        ref: ref,
        inputs: inputs
      }
    )
    core.info(
      `Command '${cmd.command}' dispatched to workflow '${workflow}' in '${cmd.repository}'`
    )
  }

```

其中Ockokit是github api的工具库，也叫github sdk。

![image-20261204201134734](../assets/pr-comment-dispatch/image-20261204201134734.png)

所以上面代码也很好理解了，你有着token，用着github sdk那不是想触发什么触发什么。其中createRepositoryDispatch 比 createWorkflowDispatch，因为向仓库推送事件，用的默认分支，而 createWorkflowDispatch 需要根据，下面的结果来，如果 参数传递传了，就用传的，没有传就参考默认的。

```ts
    const ref = slashCommand.args.named.ref
      ? slashCommand.args.named.ref
      : await this.getDefaultBranch(cmd.repository)
```

最后，就是回复小火箭表情了

```ts
    // Add the "rocket" reaction to the comment
    if (inputs.reactions)
      await githubHelperReaction.tryAddReaction(
        github.context.repo,
        commentId,
        'rocket'
      )
```

至此 slash_command_dispatch.yml 任务完成了，一个评论的任务也完成了。

