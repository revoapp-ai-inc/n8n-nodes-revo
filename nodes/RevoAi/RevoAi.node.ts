import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { appointmentDescription } from './resources/appointment';
import { callDescription } from './resources/call';

export class RevoAi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Revo AI',
		name: 'revoAi',
		icon: { light: 'file:revo.svg', dark: 'file:revo.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Look up calls and appointments that Revo AI handled',
		defaults: {
			name: 'Revo AI',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'revoAiApi', required: true }],
		requestDefaults: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Appointment', value: 'appointment' },
					{ name: 'Call', value: 'call' },
				],
				default: 'call',
			},
			...callDescription,
			...appointmentDescription,
		],
	};
}
