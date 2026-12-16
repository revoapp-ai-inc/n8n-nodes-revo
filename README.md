# @revo-ai/n8n-nodes-revo

This is an n8n community node package for [Revo AI](https://revoapp.ai), the AI receptionist for home service businesses. Revo AI answers a business's phone calls, takes job details and books appointments. With these nodes you can start an n8n workflow when Revo AI finishes a call, books an appointment or flags an urgent call, and look up calls and appointments from any workflow.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

- [Installation](#installation)
- [Nodes and operations](#nodes-and-operations)
- [Credentials](#credentials)
- [Example workflows](#example-workflows)
- [Compatibility](#compatibility)
- [Resources](#resources)
- [Version history](#version-history)

## Installation

Self-hosted n8n: an owner or admin goes to **Settings > Community nodes**, selects **Install**, and enters `@revo-ai/n8n-nodes-revo`. See n8n's [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

n8n Cloud: once the package is verified by n8n, search for "Revo" in the nodes panel.

## Nodes and operations

### Revo AI Trigger

Starts a workflow when one of these events happens in your Revo AI account:

| Event | When it fires |
|---|---|
| Call Completed | Revo AI finished a call and the summary is ready |
| Appointment Booked | Revo AI booked an appointment, or took the job details for a callback when no time was booked |
| Urgent Call | Revo AI flagged a call as urgent under your business rules |

The trigger subscribes to Revo AI when you select **Listen for test event** or activate the workflow, and removes the subscription when you stop listening or deactivate the workflow. Revo AI signs every delivery, and the trigger drops any request whose signature doesn't match or is more than five minutes old.

Revo AI only delivers to public `https` addresses without a port, so a local n8n at `localhost:5678` needs an `https` tunnel (or `WEBHOOK_URL` set to one) before the trigger can subscribe.

### Revo AI

| Resource | Operation | What it does |
|---|---|---|
| Call | Get | Get one call by its ID |
| Call | Get Many | Get calls, newest first: all calls, calls from one phone number, or urgent calls only. Urgent calls are taken from the latest 300 calls and come back as one page of up to 100 |
| Appointment | Get Many | Get appointments and callback requests, newest first, up to 100 |

Call results are simplified by default to the main fields (ID, time, length, status, direction, urgent flag, outcome, caller name and phone, job type, summary and appointment ID). Turn off **Simplify** to get every field, including the transcript.

The Revo AI node can also be used as a tool by n8n's AI Agent node.

## Credentials

You need a Revo AI account and an API key.

1. In Revo AI, go to **Settings > Integrations > API keys** and create a key.
2. In n8n, create a **Revo AI API** credential and paste the key into **API Key**.
3. Leave **Base URL** as `https://api.revoapp.ai/v1` unless Revo AI support gives you a different address.

n8n checks the key when you save the credential. Keys are sent in the `Authorization: Bearer` header. If you revoke a key in Revo AI, create a new one and update the credential.

## Example workflows

**Log every completed call in a Google Sheet**

1. Revo AI Trigger, event **Call Completed**.
2. Google Sheets, **Append Row**, mapping `created_at`, `caller_name`, `caller_phone`, `job_type` and `summary` to columns.

**Tell the team about new bookings in Slack**

1. Revo AI Trigger, event **Appointment Booked**.
2. Slack, **Send Message** to your dispatch channel, for example: `New job for {{ $json.customer_name }} at {{ $json.service_address }}`.

**Text the on-call technician about urgent calls**

1. Revo AI Trigger, event **Urgent Call**.
2. Your SMS node (for example Twilio), sending the caller's name, number and the call summary.

## Compatibility

Built with `@n8n/node-cli` 1.5 and tested against `n8n-workflow` 3.5. Call **Get** uses `toPathSegment`, which needs n8n 2.46.1 or later.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Revo AI](https://revoapp.ai)

## Version history

### 0.2.0

The trigger checks delivery signatures, explains webhook address problems and reports errors when a subscription can't be removed. Call Get Many pages through results, and Appointment Get Many takes a limit of up to 100.

### 0.1.0

First version: Revo AI Trigger (Call Completed, Appointment Booked, Urgent Call) and Revo AI (Call Get and Get Many, Appointment Get Many).
