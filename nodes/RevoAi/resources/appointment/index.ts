import type { INodeProperties } from 'n8n-workflow';
import { unwrapList } from '../../shared';

const showForAppointment = { resource: ['appointment'] };
const showForGetMany = { resource: ['appointment'], operation: ['getAll'] };

export const appointmentDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForAppointment },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many appointments',
				description: 'Get appointments and callback requests, newest first',
				routing: {
					request: { method: 'GET', url: '/appointments' },
					output: { postReceive: [unwrapList] },
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: showForGetMany },
		routing: {
			send: { type: 'query', property: 'limit' },
			output: { maxResults: '={{ $value }}' },
		},
	},
];
