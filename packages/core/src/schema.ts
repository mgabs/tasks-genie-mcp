/**
 * @fileoverview User-Defined Attribute (UDA) Schema and Validation
 */

import _Ajv from 'ajv';
const Ajv = _Ajv as unknown as typeof _Ajv.default;
import _addFormats from 'ajv-formats';
const addFormats = _addFormats as unknown as typeof _addFormats.default | any;
import { ValidationError } from './errors.js';

/**
 * Interface for UDA Schema configuration
 */
export interface UDASchema {
	[key: string]: {
		type: string;
		label?: string;
		description?: string;
		enum?: any[];
		minimum?: number;
		maximum?: number;
		pattern?: string;
		required?: boolean;
	};
}

/**
 * Service to validate task attributes against user-defined schemas
 */
export class SchemaValidator {
	private ajv: _Ajv.default;

	constructor() {
		this.ajv = new Ajv({ allErrors: true, useDefaults: true });
		if (typeof addFormats === 'function') {
			(addFormats as any)(this.ajv);
		} else if (addFormats && typeof (addFormats as any).default === 'function') {
			(addFormats as any).default(this.ajv);
		}
	}

	/**
	 * Validate a task's UDA map against a schema
	 * @param uda - The user-defined attributes to validate
	 * @param schema - The schema to validate against
	 */
	validate(uda: Record<string, any>, schema: UDASchema): void {
		const jsonSchema = this.convertToJSONSchema(schema);
		const validate = this.ajv.compile(jsonSchema);
		const valid = validate(uda);

		if (!valid) {
			const errors = validate.errors?.map((e: any) => `${e.instancePath} ${e.message}`).join(', ');
			throw new ValidationError(`UDA validation failed: ${errors}`, validate.errors);
		}
	}

	/**
	 * Transform Genie UDASchema to standard JSON Schema
	 */
	private convertToJSONSchema(schema: UDASchema): any {
		const properties: any = {};
		const required: string[] = [];

		for (const [key, config] of Object.entries(schema)) {
			properties[key] = {
				type: config.type,
				description: config.description,
				enum: config.enum,
				minimum: config.minimum,
				maximum: config.maximum,
				pattern: config.pattern
			};

			if (config.required) {
				required.push(key);
			}
		}

		return {
			type: 'object',
			properties,
			required,
			additionalProperties: true // Allow non-schema UDAs for flexibility
		};
	}
}
