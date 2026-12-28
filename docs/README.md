# PRism product tour

[Run the demo](../DEMO.md) · [V1 limits](v1-limits.md) · [Release checklist](release-checks.md) · [Earlier video walkthrough](media/PRism-showcase.mp4)

These screens come from a local production build with the demo account. Repository names, reviews and activity are sample data. The demo disables new review requests.

## 1. Inspect a suggested change

On the [landing page](images/hero.png), select **Preview suggested fix**. The checkout example shows why a retry count of zero should stay zero. Under **Compare**, switch between **Preview Legacy** and **Preview Graph** to see the same change as a summary or a line-specific finding.

![Legacy reviewer brief and Graph line finding for the same change](images/comparison.png)

## 2. Check the workspace

The dashboard separates connected repositories from review activity. Disconnecting a repository can lower the active count while older reviews remain in the workspace.

![Dashboard showing repository counts, monthly activity and dated contribution calendar](images/overview.png)

Use the top-right switch to change themes. The landing page’s **Dashboard** tour follows that choice. Select a view and use **Enlarge screenshot** for a closer look.

**Light mode** · [Overview](../public/dashboard-tour/overview-light.png) · [Repositories](../public/dashboard-tour/connections-light.png) · [Reviews](../public/dashboard-tour/history-light.png) · [Subscription](../public/dashboard-tour/billing-light.png) · [Settings](../public/dashboard-tour/settings-repos-light.png)

## 3. Control automatic reviews

Search for a repository. Select **Pause reviews** to stop automatic reviews or **Skip drafts until ready** to wait until the author marks a pull request ready. Check the index status before relying on repository context.

With a live account, hold the connect button on a repository to start indexing. In [Settings → Repositories](images/settings-repos.png), you can disconnect one repository or all of them. Hold to confirm or release early to cancel.

![Repository list with filters, index status and review preferences](images/connections.png)

## 4. Read a review

Enter a title, repository name or PR number and press **Search**. Use **All repositories** to filter by **Connected** or **Disconnected**. With a live account, expand **Request a review** to start a review from the dashboard.

In the demo, search for `142` and open the Graph review. Read the high-severity finding first, then compare it with the [Legacy review on PR #138](images/legacy.png). **Review scope** says coverage was not recorded for this sample, so you cannot tell how many files were examined.

![Review history with connection filters and pull request titles](images/history.png)

![Graph review of duplicate webhook processing with two line references](images/brief.png)

## 5. Check remaining capacity

The subscription page separates connection slots from review usage. Both public and private reviews draw from the same allowance. See [plan limits and reset rules](v1-limits.md).

On a live account, slide to confirm a billing action. Keyboard users can activate the control twice within four seconds. The demo is for inspecting usage only.

![Pro account showing connected slots, account usage and repository usage](images/billing.png)

## On a phone

<p>
  <img width="31%" src="images/landing-phone.png" alt="Mobile sign-in page">
  <img width="31%" src="images/overview-phone.png" alt="Mobile workspace overview">
  <img width="31%" src="images/history-phone.png" alt="Mobile review history">
</p>

## Engineering guides

| Question                                | Guide                                                                                   |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| How does a webhook become a review?     | [Architecture](architecture.md)                                                         |
| How much of a change can PRism see?     | [Size and cost limits](v1-limits.md)                                                    |
| How were the review engines evaluated?  | [Pipeline experiments](ai-pipeline.md) and [evaluation methodology](../evals/README.md) |
| What still needs a live check?          | [Release checks](release-checks.md)                                                     |
| How do I operate the worker?            | [Queues, retries and metering](queue.md)                                                |
| How do I prepare the host and database? | [Deployment](deployment.md) and [migrations](migrations.md)                             |
| What was covered in the earlier audit?  | [Security audit](security-audit.md)                                                     |
