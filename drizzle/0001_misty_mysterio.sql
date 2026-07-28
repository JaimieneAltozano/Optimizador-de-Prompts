CREATE TABLE `prompt_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionKey` varchar(64) NOT NULL,
	`userId` int,
	`title` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `prompt_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `prompt_sessions_sessionKey_unique` UNIQUE(`sessionKey`)
);
--> statement-breakpoint
CREATE TABLE `prompt_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionKey` varchar(64) NOT NULL,
	`versionNumber` int NOT NULL DEFAULT 1,
	`promptText` text NOT NULL,
	`tokenCount` int DEFAULT 0,
	`scoreClarity` int DEFAULT 0,
	`scoreSpecificity` int DEFAULT 0,
	`scoreRole` int DEFAULT 0,
	`scoreConstraints` int DEFAULT 0,
	`scoreFormat` int DEFAULT 0,
	`scoreTemperature` int DEFAULT 0,
	`scoreGlobal` int DEFAULT 0,
	`classification` enum('Básico','Estable','Óptimo') DEFAULT 'Básico',
	`suggestions` json,
	`improvedPrompt` text,
	`optimizedPrompt` text,
	`optimizedTokenCount` int DEFAULT 0,
	`versionType` enum('original','improved','optimized') DEFAULT 'original',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prompt_versions_id` PRIMARY KEY(`id`)
);
