import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { simplifyCalls, unwrapList } from '../../shared';

const showForCall = { resource: ['call'] };
const showForGet = { resource: ['call'], operation: ['get'] };
const showForGetMany = { resource: ['call'], operation: ['getAll'] };

export const callDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: showForCall },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a call',
				description: 'Get one call by its ID',
				routing: {
					request: {
						method: 'GET',
						url: '=/calls/{{ toPathSegment($parameter.callId) }}',
					},
					output: { postReceive: [simplifyCalls] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many calls',
				description: 'Get calls, newest first, optionally from one phone number',
				routing: {
					request: {
						method: 'GET',
						url: '={{ $parameter.filters && $parameter.filters.phone ? "/calls/search" : "/calls" }}',
					},
					output: { postReceive: [unwrapList, simplifyCalls] },
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Call ID',
		name: 'callId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the call, as Revo AI shows it in a trigger or in Get Many',
		displayOptions: { show: showForGet },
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
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: showForGetMany },
		options: [
			{
				displayName: 'Phone Number',
				name: 'phone',
				type: 'string',
				default: '',
				placeholder: '+15551234567',
				description: 'Only calls from this number, in international format',
				routing: { send: { type: 'query', property: 'phone' } },
			},
			{
				displayName: 'Urgent Only',
				name: 'urgent',
				type: 'boolean',
				default: false,
				description: 'Whether to return only calls that Revo AI flagged as urgent',
				routing: {
					send: { type: 'query', property: 'urgent', value: '={{ $value ? "true" : undefined }}' },
				},
			},
		],
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		description:
			'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: { show: { resource: ['call'], operation: ['get', 'getAll'] } },
	},
];
