import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class RevoAiApi implements ICredentialType {
	name = 'revoAiApi';

	displayName = 'Revo AI API';

	icon = { light: 'file:../nodes/RevoAi/revo.png', dark: 'file:../nodes/RevoAi/revo.dark.png' } as const;

	documentationUrl = 'https://github.com/revoapp-ai-inc/n8n-nodes-revo?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create a key in Revo AI under Settings > Integrations > API keys and paste it here',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.revoapp.ai/v1',
			description: 'Leave this as it is unless Revo AI support gives you a different address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			url: '/me',
		},
	};
}
