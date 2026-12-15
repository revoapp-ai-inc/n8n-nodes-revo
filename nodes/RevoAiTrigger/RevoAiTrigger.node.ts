import { createHmac, timingSafeEqual } from 'crypto';
import {
	NodeApiError,
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestMethods,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';

async function revoRequest(
	this: IHookFunctions,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
): Promise<IDataObject> {
	const credentials = await this.getCredentials('revoAiApi');
	const baseUrl = String(credentials.baseUrl || 'https://api.revoapp.ai/v1').replace(/\/+$/, '');
	return (await this.helpers.httpRequestWithAuthentication.call(this, 'revoAiApi', {
		method,
		url: `${baseUrl}${path}`,
		body,
		json: true,
	})) as IDataObject;
}

function statusOf(error: unknown): number | undefined {
	const e = error as {
		httpCode?: string;
		status?: number;
		response?: { status?: number };
		cause?: { status?: number; response?: { status?: number } };
	};
	if (e.httpCode) return Number(e.httpCode);
	return e.status ?? e.response?.status ?? e.cause?.status ?? e.cause?.response?.status;
}

const MAX_SIGNATURE_AGE_SECONDS = 5 * 60;

/**
 * Revo AI signs each delivery with the secret returned by POST /hooks:
 * X-Revo-Signature is "v1=" + hex HMAC-SHA256 of "{X-Revo-Timestamp}.{raw body}".
 */
export function isValidRevoSignature(
	secret: string,
	timestamp: string,
	signature: string,
	rawBody: string,
	nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
	if (!/^\d+$/.test(timestamp) || !signature.startsWith('v1=')) return false;
	if (Math.abs(nowSeconds - Number(timestamp)) > MAX_SIGNATURE_AGE_SECONDS) return false;
	const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
	const given = signature.slice(3);
	if (given.length !== expected.length) return false;
	return timingSafeEqual(Buffer.from(given, 'utf8'), Buffer.from(expected, 'utf8'));
}

export class RevoAiTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Revo AI Trigger',
		name: 'revoAiTrigger',
		icon: { light: 'file:revo.svg', dark: 'file:revo.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when Revo AI finishes a call, books an appointment or flags an urgent call',
		defaults: {
			name: 'Revo AI Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'revoAiApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				required: true,
				default: 'call.completed',
				options: [
					{
						name: 'Appointment Booked',
						value: 'appointment.booked',
						description:
							'Revo AI booked an appointment, or took the details for a callback',
					},
					{
						name: 'Call Completed',
						value: 'call.completed',
						description: 'Revo AI finished a call and the summary is ready',
					},
					{
						name: 'Urgent Call',
						value: 'call.urgent',
						description: 'Revo AI flagged a call as urgent under the business rules',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (!staticData.hookId) return false;
				if (staticData.event !== this.getNodeParameter('event')) {
					// The user switched events: drop the old subscription so create() makes a new one.
					try {
						await revoRequest.call(this, 'DELETE', `/hooks/${encodeURIComponent(String(staticData.hookId))}`);
					} catch (error) {
						if (statusOf(error) !== 404) throw new NodeApiError(this.getNode(), error as JsonObject);
					}
					delete staticData.hookId;
					delete staticData.event;
					delete staticData.secret;
					return false;
				}
				try {
					const hook = await revoRequest.call(
						this,
						'GET',
						`/hooks/${encodeURIComponent(String(staticData.hookId))}`,
					);
					// A saved subscription for another URL (test vs production) doesn't count.
					if (hook.target_url && hook.target_url !== this.getNodeWebhookUrl('default')) return false;
					return true;
				} catch (error) {
					const status = statusOf(error);
					if (status === 404) {
						delete staticData.hookId;
						delete staticData.event;
						delete staticData.secret;
						return false;
					}
					// The API may not offer GET /hooks/{id}. Then trust the saved subscription.
					if (status === 405) return true;
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const event = this.getNodeParameter('event') as string;
				let response: IDataObject;
				try {
					response = await revoRequest.call(this, 'POST', '/hooks', {
						event,
						target_url: this.getNodeWebhookUrl('default'),
						source: 'n8n',
					});
				} catch (error) {
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}
				if (!response.id) {
					throw new NodeApiError(this.getNode(), response as JsonObject, {
						message: 'Revo AI did not return a subscription ID',
						description: 'Check that the API key is valid and that the Base URL in the credential is correct',
					});
				}
				const staticData = this.getWorkflowStaticData('node');
				staticData.hookId = response.id;
				staticData.event = event;
				// Revo AI returns the signing secret only in this response.
				if (response.secret) staticData.secret = response.secret;
				else delete staticData.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node');
				if (!staticData.hookId) return true;
				try {
					await revoRequest.call(this, 'DELETE', `/hooks/${encodeURIComponent(String(staticData.hookId))}`);
				} catch (error) {
					// 404 means Revo AI already removed it.
					if (statusOf(error) !== 404) return false;
				}
				delete staticData.hookId;
				delete staticData.event;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = this.getBodyData();
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		// Subscriptions made before Revo AI signed deliveries have no secret and arrive unsigned.
		if (secret) {
			const headers = this.getHeaderData() as IDataObject;
			const req = this.getRequestObject() as { rawBody?: Buffer | string };
			const rawBody = req.rawBody !== undefined ? req.rawBody.toString() : JSON.stringify(body);
			const valid = isValidRevoSignature(
				secret,
				String(headers['x-revo-timestamp'] ?? ''),
				String(headers['x-revo-signature'] ?? ''),
				rawBody,
			);
			if (!valid) {
				const res = this.getResponseObject();
				res.status(401).json({ message: 'Invalid Revo AI signature' });
				return { noWebhookResponse: true };
			}
		}
		return {
			workflowData: [this.helpers.returnJsonArray(body)],
		};
	}
}
