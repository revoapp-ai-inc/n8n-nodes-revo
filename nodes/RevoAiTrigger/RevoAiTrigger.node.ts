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
					return false;
				}
				try {
					await revoRequest.call(this, 'GET', `/hooks/${encodeURIComponent(String(staticData.hookId))}`);
					return true;
				} catch (error) {
					const status = statusOf(error);
					if (status === 404) {
						delete staticData.hookId;
						delete staticData.event;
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
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = this.getBodyData();
		return {
			workflowData: [this.helpers.returnJsonArray(body)],
		};
	}
}
