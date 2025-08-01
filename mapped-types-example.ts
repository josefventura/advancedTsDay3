// Domain model complejo con union types
interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

interface Product extends BaseEntity {
  type: 'product';
  name: string;
  price: number;
  category: string;
  inStock: boolean;
  metadata: {
    weight: number;
    dimensions: { width: number; height: number; depth: number };
    tags: string[];
  };
}

interface Service extends BaseEntity {
  type: 'service';
  name: string;
  hourlyRate: number;
  category: string;
  available: boolean;
  metadata: {
    duration: number;
    requirements: string[];
    location: 'remote' | 'onsite' | 'hybrid';
  };
}

interface Subscription extends BaseEntity {
  type: 'subscription';
  name: string;
  monthlyPrice: number;
  category: string;
  active: boolean;
  metadata: {
    features: string[];
    limits: { users: number; storage: number };
    billingCycle: 'monthly' | 'yearly';
  };
}
//creacion automatica de validaciones usando mapped types y distributive conditional types
type PropertyValidator<T> = {
    [K in keyof T ]: (value: T[K]) => boolean 
}

const productValidators: PropertyValidator<Partial<Product>> = {
  name: value => typeof value === 'string' && value.length > 0,
  price: value => typeof value === 'number' && value >= 0,
  category: value => typeof value === 'string' && value.length > 0,
  inStock: value => typeof value === 'boolean',
  metadata: value =>
    typeof value === 'object' &&
    typeof value.weight === 'number' &&
    typeof value.dimensions === 'object' &&
    Array.isArray(value.tags),
};

const serviceValidators: PropertyValidator<Partial<Service>> = {
  name: value => typeof value === 'string' && value.length > 0,
  hourlyRate: value => typeof value === 'number' && value >= 0,
  category: value => typeof value === 'string' && value.length > 0,
  available: value => typeof value === 'boolean',
  metadata: value =>
    typeof value === 'object' &&
    typeof value.duration === 'number' &&
    Array.isArray(value.requirements)&&
    ['remote', 'onsite', 'hybrid'].includes(value.location),
};

const subscriptionValidators: PropertyValidator<Partial<Subscription>> = {
  name: value => typeof value === 'string' && value.length > 0,
  monthlyPrice: value => typeof value === 'number' && value >= 0,
  category: value => typeof value === 'string' && value.length > 0,
  active: value => typeof value === 'boolean',
  metadata: value =>
    typeof value === 'object' &&
     Array.isArray(value.features) &&
    typeof value.limits === 'object' &&
    ['monthly', 'yearly'].includes(value.billingCycle)
};

type CatalogItem = Product | Service | Subscription;

// Sistema de transformaciones usando mapped types y distributive conditional types

// 1. Crear API response types
type ToApiResponse<T extends BaseEntity> = T extends { type: infer U }
  ? {
      type: U;
      id: T['id'];
      data: Omit<T, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>;
      meta: {
        createdAt: string;
        updatedAt: string;
        version: number;
      };
    }
  : never;

type CatalogApiResponses = ToApiResponse<CatalogItem>;

// 2. Crear update request types
type ToUpdateRequest<T> = T extends { type: infer U }
  ? {
      type: U;
      updates: Partial<Omit<T, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>>;
      reason?: string;
    }
  : never;

type CatalogUpdateRequests = ToUpdateRequest<CatalogItem>;

// 3. Mapped type para crear validation schemas
type CreateValidationSchema<T> = {
  [K in keyof T]: T[K] extends string
    ? { type: 'string'; required: boolean; pattern?: RegExp }
    : T[K] extends number
    ? { type: 'number'; required: boolean; min?: number; max?: number }
    : T[K] extends boolean
    ? { type: 'boolean'; required: boolean }
    : T[K] extends Date
    ? { type: 'date'; required: boolean }
    : T[K] extends object
    ? { type: 'object'; required: boolean; schema: CreateValidationSchema<T[K]> }
    : { type: 'any'; required: boolean };
};

// 4. Distributive transformation para crear event types
type ToEventType<T> = T extends { type: infer U }
  ? {
      eventType: `${string & U}Changed`;
      entityId: string;
      changes: Partial<Omit<T, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>>;
      metadata: {
        timestamp: Date;
        userId: string;
        source: string;
      };
    }
  : never;

type CatalogEvents = ToEventType<CatalogItem>;

// 5. Mapped type para crear getters y setters
type CreateAccessors<T> = {
  [K in keyof T as K extends 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version' 
    ? never 
    : `get${Capitalize<string & K>}`]: () => T[K];
} & {
  [K in keyof T as K extends 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'
    ? never
    : `set${Capitalize<string & K>}`]: (value: T[K]) => void;
};

// 6. Sistema de serialization
type CreateSerializers<T> = {
  [K in keyof T]: T[K] extends Date
    ? (value: T[K]) => string
    : T[K] extends object
    ? (value: T[K]) => Record<string, any>
    : (value: T[K]) => T[K];
};

// 7. Factory para crear instances
class CatalogItemFactory {
  static createProduct(data: Omit<Product, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>): Product {
    //usando validaciones
    const isValidName = productValidators.name!(data.name); 
    if (!isValidName) {
      throw new Error('Invalid product name');
    }
    return {
      id: `product_${Date.now()}`,
      type: 'product',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
      ...data
    };
  }
  
  static createService(data: Omit<Service, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>): Service {
    //usando validaciones
    const isValidPrice = serviceValidators.hourlyRate!(data.hourlyRate);
    if (!isValidPrice) {
      throw new Error('Invalid service hourly rate');
    }
    const isValidMetadata = serviceValidators.metadata!(data.metadata);
    if (!isValidMetadata) {
      throw new Error('Invalid service metadata');
    }
    return {
      id: `service_${Date.now()}`,
      type: 'service',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
      ...data
    };
  }
  
  static createSubscription(data: Omit<Subscription, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>): Subscription {
    //usando validaciones
    const isValidPrice = subscriptionValidators.monthlyPrice!(data.monthlyPrice);
    if (!isValidPrice) {
        throw new Error('Invalid subscription monthly price');
    }
    return {
      id: `subscription_${Date.now()}`,
      type: 'subscription',
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
      ...data
    };
  }
}

// 8. Type-safe processor que usa distributive conditional types
class CatalogProcessor {
  static processItem<T extends CatalogItem>(item: T): ToApiResponse<T> {
    const { id, type, createdAt, updatedAt, version, ...data } = item;
    
    return {
      type: type as any,
      id,
      data: data as any,
      meta: {
        createdAt: createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
        version
      }
    } as ToApiResponse<T>;
  }
  
  static createEvent<T extends CatalogItem>(
    item: T, 
    changes: Partial<Omit<T, 'id' | 'type' | 'createdAt' | 'updatedAt' | 'version'>>,
    userId: string
  ): ToEventType<T> {
    return {
      eventType: `${item.type}Changed` as any,
      entityId: item.id,
      changes,
      metadata: {
        timestamp: new Date(),
        userId,
        source: 'catalog-service'
      }
    } as ToEventType<T>;
  }
}

// Uso del sistema
const product = CatalogItemFactory.createProduct({
  name: 'laksjndflk',
  price: 999,
  category: 'Electronics',
  inStock: true,
  metadata: {
    weight: 2.5,
    dimensions: { width: 30, height: 20, depth: 2 },
    tags: ['laptop', 'computer', 'portable']
  }
});

const apiResponse = CatalogProcessor.processItem(product);
const productEvent = CatalogProcessor.createEvent(product, { price: 899 }, 'user123');

console.log('API Response:', apiResponse);
console.log('Event:', productEvent);