import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
} from 'n8n-workflow';

/**
 * List endpoints may answer with a bare array or with `{ data: [...], next_cursor }`.
 * This turns either shape into one n8n item per object.
 */
export async function unwrapList(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	const body = response.body as IDataObject | IDataObject[] | undefined;
	let list: IDataObject[] = [];
	if (Array.isArray(body)) {
		list = body;
	} else if (body && Array.isArray(body.data)) {
		list = body.data as IDataObject[];
	} else if (items.length === 1 && Array.isArray(items[0].json)) {
		list = items[0].json as unknown as IDataObject[];
	} else {
		return items;
	}
	return list.map((json) => ({ json }));
}

/** Fields kept when Simplify is on. The transcript and other long fields are dropped. */
const SIMPLE_CALL_FIELDS = [
	'id',
	'created_at',
	'duration_seconds',
	'status',
	'direction',
	'urgent',
	'outcome',
	'caller_name',
	'caller_phone',
	'job_type',
	'summary',
	'appointment_id',
];

export async function simplifyCalls(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const simplify = this.getNodeParameter('simplify', true) as boolean;
	if (!simplify) return items;
	return items.map((item) => {
		const simple: IDataObject = {};
		for (const key of SIMPLE_CALL_FIELDS) {
			if (key in item.json) simple[key] = item.json[key];
		}
		return { ...item, json: simple };
	});
}
