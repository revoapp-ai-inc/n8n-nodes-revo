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
				description: 'Get many calls, newest first, optionally from one phone number or urgent only',
				routing: {
					request: {
						method: 'GET',
						url: '={{ $parameter.filter === "urgent" ? "/calls" : "/calls/search" }}',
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
		displayName: 'Filter',
		name: 'filter',
		type: 'options',
		default: 'all',
		description: 'Which calls to get',
		displayOptions: { show: showForGetMany },
		options: [
			{ name: 'All Calls', value: 'all' },
			{ name: 'From a Phone Number', value: 'phone' },
			{
				name: 'Urgent Only',
				value: 'urgent',
				description: 'Calls Revo AI flagged as urgent, from the latest 300 calls. Returns one page of up to 100.',
			},
		],
		routing: {
			send: {
				type: 'query',
				property: 'urgent',
				value: '={{ $value === "urgent" ? "true" : undefined }}',
			},
		},
	},
	{
		displayName: 'Phone Number',
		name: 'phone',
		type: 'string',
		required: true,
		default: '',
		placeholder: '+15551234567',
		description: 'Only calls from this number, in international format',
		displayOptions: { show: { ...showForGetMany, filter: ['phone'] } },
		routing: { send: { type: 'query', property: 'phone' } },
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { ...showForGetMany, filter: ['all', 'phone'] } },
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
		displayOptions: { show: { ...showForGetMany, filter: ['all', 'phone'], returnAll: [false] } },
		routing: {
			send: { type: 'query', property: 'limit' },
			output: { maxResults: '={{ $value }}' },
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		description: 'Max number of results to return',
		// Urgent calls come back as one page of up to 100, so there is no Return All here.
		displayOptions: { show: { ...showForGetMany, filter: ['urgent'] } },
		routing: {
			send: { type: 'query', property: 'limit' },
			output: { maxResults: '={{ $value }}' },
		},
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
