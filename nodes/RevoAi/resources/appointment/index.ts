import type { IDataObject, INodeProperties } from 'n8n-workflow';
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
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: showForGetMany },
		routing: {
			send: { paginate: '={{ $value }}' },
			operations: {
				pagination: {
					type: 'generic',
					properties: {
						continue: '={{ !!($response.body && $response.body.next_cursor) }}',
						// Keep the filters already on the request, ask for full pages, and add the cursor from the last page.
						request: {
							qs: '={{ Object.assign({}, $request.qs, { limit: 100 }, $response.body && $response.body.next_cursor ? { cursor: $response.body.next_cursor } : {}) }}' as unknown as IDataObject,
						},
					},
				},
			},
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { ...showForGetMany, returnAll: [false] } },
		routing: {
			send: { type: 'query', property: 'limit' },
			output: { maxResults: '={{ $value }}' },
		},
	},
];
